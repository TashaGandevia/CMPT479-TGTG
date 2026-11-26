const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const tmpDirs = [];

const createProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL1-"));
	tmpDirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const build = (dir, extra = {}) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "development",
			devtool: false,
			target: "node",
			context: dir,
			entry: path.join(dir, "index.js"),
			output: { path: path.join(dir, "dist") },
			optimization: {
				minimize: false,
				concatenateModules: false,
				sideEffects: false,
				usedExports: false
			},
			...extra
		});
		compiler.run((err, stats) => {
			if (err) return reject(err);
			const compilation = stats.compilation;
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve({ stats, compilation });
			});
		});
	});

const chunkFiles = (compilation, chunk) =>
	Array.from(compilation.chunkGraph.getChunkModules(chunk))
		.map((m) => m.resource && path.basename(m.resource))
		.filter(Boolean)
		.sort();

const getChunks = (compilation) => {
	const { chunkGraph } = compilation;
	const all = Array.from(compilation.chunks);
	return {
		initial: all.filter((c) => chunkGraph.getNumberOfEntryModules(c) > 0),
		async: all.filter((c) => chunkGraph.getNumberOfEntryModules(c) === 0)
	};
};

afterAll(() => {
	for (const dir of tmpDirs) {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

describe("processBlock (via buildChunkGraph)", () => {
	it("adds all statically referenced modules to the entry chunk", async () => {
		const dir = createProject({
			"index.js": 'require("./a"); require("./b"); module.exports = 1;',
			"a.js": 'require("./c"); module.exports = "a";',
			"b.js": 'module.exports = "b";',
			"c.js": 'module.exports = "c";'
		});
		const { stats, compilation } = await build(dir);
		expect(stats.hasErrors()).toBe(false);
		const { initial, async } = getChunks(compilation);
		expect(initial).toHaveLength(1);
		expect(async).toHaveLength(0);
		expect(chunkFiles(compilation, initial[0])).toEqual([
			"a.js",
			"b.js",
			"c.js",
			"index.js"
		]);
	});

	it("traverses async blocks and creates a separate chunk", async () => {
		const dir = createProject({
			"index.js": 'import("./async").then(() => {}); module.exports = 1;',
			"async.js": 'require("./dep"); module.exports = "async";',
			"dep.js": 'module.exports = "dep";'
		});
		const { stats, compilation } = await build(dir);
		expect(stats.hasErrors()).toBe(false);
		const { initial, async } = getChunks(compilation);
		expect(initial).toHaveLength(1);
		expect(async).toHaveLength(1);
		expect(chunkFiles(compilation, initial[0])).toEqual(["index.js"]);
		expect(chunkFiles(compilation, async[0])).toEqual(["async.js", "dep.js"]);
	});

	it("skips modules that are already available in parent chunks", async () => {
		const dir = createProject({
			"index.js":
				'require("./shared"); import("./async").then(() => {}); module.exports = 1;',
			"async.js": 'require("./shared"); require("./own"); module.exports = 2;',
			"shared.js": 'module.exports = "shared";',
			"own.js": 'module.exports = "own";'
		});
		const { stats, compilation } = await build(dir);
		expect(stats.hasErrors()).toBe(false);
		const { initial, async } = getChunks(compilation);
		expect(chunkFiles(compilation, initial[0])).toEqual([
			"index.js",
			"shared.js"
		]);
		expect(async).toHaveLength(1);
		expect(chunkFiles(compilation, async[0])).toEqual(["async.js", "own.js"]);
	});

	it("handles nested async blocks", async () => {
		const dir = createProject({
			"index.js": 'import("./one").then(() => {}); module.exports = 1;',
			"one.js": 'import("./two").then(() => {}); module.exports = 2;',
			"two.js": 'module.exports = 3;'
		});
		const { stats, compilation } = await build(dir);
		expect(stats.hasErrors()).toBe(false);
		const { initial, async } = getChunks(compilation);
		expect(initial).toHaveLength(1);
		expect(async).toHaveLength(2);
		const contents = async.map((c) => chunkFiles(compilation, c));
		expect(contents).toContainEqual(["one.js"]);
		expect(contents).toContainEqual(["two.js"]);
	});

	it("creates one chunk per async block when there are several in a module", async () => {
		const dir = createProject({
			"index.js":
				'import("./x").then(() => {}); import("./y").then(() => {}); module.exports = 1;',
			"x.js": 'module.exports = "x";',
			"y.js": 'module.exports = "y";'
		});
		const { stats, compilation } = await build(dir);
		expect(stats.hasErrors()).toBe(false);
		const { async } = getChunks(compilation);
		expect(async).toHaveLength(2);
		const contents = async.map((c) => chunkFiles(compilation, c)).sort();
		expect(contents).toEqual([["x.js"], ["y.js"]]);
	});

	it("handles circular dependencies without duplicating modules", async () => {
		const dir = createProject({
			"index.js": 'require("./a"); module.exports = 1;',
			"a.js": 'require("./b"); module.exports = "a";',
			"b.js": 'require("./a"); module.exports = "b";'
		});
		const { stats, compilation } = await build(dir);
		expect(stats.hasErrors()).toBe(false);
		const { initial } = getChunks(compilation);
		expect(initial).toHaveLength(1);
		expect(chunkFiles(compilation, initial[0])).toEqual([
			"a.js",
			"b.js",
			"index.js"
		]);
	});

	it("assigns pre-order indices following the order of references", async () => {
		const dir = createProject({
			"index.js": 'require("./a"); require("./b"); module.exports = 1;',
			"a.js": 'module.exports = "a";',
			"b.js": 'module.exports = "b";'
		});
		const { compilation } = await build(dir);
		const byName = {};
		for (const m of compilation.modules) {
			if (m.resource) byName[path.basename(m.resource)] = m;
		}
		const mg = compilation.moduleGraph;
		const idx = mg.getPreOrderIndex(byName["index.js"]);
		const a = mg.getPreOrderIndex(byName["a.js"]);
		const b = mg.getPreOrderIndex(byName["b.js"]);
		expect(idx).toBeLessThan(a);
		expect(a).toBeLessThan(b);
	});

	it("puts modules of a shared async import into the async chunk only once", async () => {
		const dir = createProject({
			"index.js":
				'import("./lazy").then(() => {}); import("./lazy").then(() => {}); module.exports = 1;',
			"lazy.js": 'module.exports = "lazy";'
		});
		const { stats, compilation } = await build(dir);
		expect(stats.hasErrors()).toBe(false);
		const { async } = getChunks(compilation);
		const withLazy = async.filter((c) =>
			chunkFiles(compilation, c).includes("lazy.js")
		);
		expect(withLazy).toHaveLength(1);
	});
});
