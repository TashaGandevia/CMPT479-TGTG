const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const tmpDirs = [];

const createFixture = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-processBlock-"));
	tmpDirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const build = (files, extraOptions = {}) => {
	const dir = createFixture(files);
	return new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			context: dir,
			entry: "./index.js",
			target: "node",
			devtool: false,
			output: { path: path.join(dir, "dist") },
			optimization: { chunkIds: "named", moduleIds: "named" },
			...extraOptions
		});
		compiler.run((err, stats) => {
			if (err) {
				return compiler.close(() => reject(err));
			}
			const compilation = stats.compilation;
			const result = { stats, compilation, dir };
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(result);
			});
		});
	});
};

// returns { chunkName: [sorted module basenames] }
const getChunkContents = (compilation) => {
	const { chunkGraph } = compilation;
	const result = {};
	for (const chunk of compilation.chunks) {
		const name = chunk.name || String(chunk.id);
		result[name] = Array.from(chunkGraph.getChunkModules(chunk))
			.filter((m) => m.resource)
			.map((m) => path.basename(m.resource))
			.sort();
	}
	return result;
};

afterAll(() => {
	for (const dir of tmpDirs) {
		try {
			fs.rmSync(dir, { recursive: true, force: true });
		} catch (_err) {
			// ignore
		}
	}
});

describe("buildChunkGraph processBlock (via webpack)", () => {
	jest.setTimeout(60000);

	it("adds all synchronously referenced modules to the entry chunk", async () => {
		const { stats, compilation } = await build({
			"index.js": 'require("./a"); require("./b");',
			"a.js": 'require("./c"); module.exports = "a";',
			"b.js": 'module.exports = "b";',
			"c.js": 'module.exports = "c";'
		});
		expect(stats.hasErrors()).toBe(false);
		const contents = getChunkContents(compilation);
		expect(Object.keys(contents)).toEqual(["main"]);
		expect(contents.main).toEqual(["a.js", "b.js", "c.js", "index.js"]);
	});

	it("creates a separate chunk for async blocks and keeps the module out of the parent", async () => {
		const { stats, compilation } = await build({
			"index.js": 'import(/* webpackChunkName: "async" */ "./async");',
			"async.js": 'require("./dep"); module.exports = 1;',
			"dep.js": "module.exports = 2;"
		});
		expect(stats.hasErrors()).toBe(false);
		const contents = getChunkContents(compilation);
		expect(contents.main).toEqual(["index.js"]);
		expect(contents.async).toEqual(["async.js", "dep.js"]);
	});

	it("skips modules that are already available from parent chunks", async () => {
		const { stats, compilation } = await build({
			"index.js":
				'require("./shared"); import(/* webpackChunkName: "async" */ "./async");',
			"async.js": 'require("./shared"); require("./own");',
			"shared.js": "module.exports = 'shared';",
			"own.js": "module.exports = 'own';"
		});
		expect(stats.hasErrors()).toBe(false);
		const contents = getChunkContents(compilation);
		expect(contents.main).toEqual(["index.js", "shared.js"]);
		expect(contents.async).toEqual(["async.js", "own.js"]);
	});

	it("includes shared modules in sibling async chunks when not available in the parent", async () => {
		const { stats, compilation } = await build({
			"index.js":
				'import(/* webpackChunkName: "a" */ "./a"); import(/* webpackChunkName: "b" */ "./b");',
			"a.js": 'require("./shared");',
			"b.js": 'require("./shared");',
			"shared.js": "module.exports = 1;"
		});
		expect(stats.hasErrors()).toBe(false);
		const contents = getChunkContents(compilation);
		expect(contents.main).toEqual(["index.js"]);
		expect(contents.a).toEqual(["a.js", "shared.js"]);
		expect(contents.b).toEqual(["b.js", "shared.js"]);
	});

	it("handles circular dependencies without duplicating or looping", async () => {
		const { stats, compilation } = await build({
			"index.js": 'require("./a");',
			"a.js": 'require("./b"); exports.a = 1;',
			"b.js": 'require("./a"); exports.b = 2;'
		});
		expect(stats.hasErrors()).toBe(false);
		const contents = getChunkContents(compilation);
		expect(contents.main).toEqual(["a.js", "b.js", "index.js"]);
	});

	it("does not add a module twice when referenced multiple times from the same chunk", async () => {
		const { stats, compilation } = await build({
			"index.js": 'require("./a"); require("./a"); require("./b");',
			"a.js": 'require("./b");',
			"b.js": "module.exports = 1;"
		});
		expect(stats.hasErrors()).toBe(false);
		const mainChunk = Array.from(compilation.chunks).find(
			(c) => c.name === "main"
		);
		const names = Array.from(
			compilation.chunkGraph.getChunkModules(mainChunk)
		).map((m) => path.basename(m.resource));
		expect(names.sort()).toEqual(["a.js", "b.js", "index.js"]);
	});

	it("traverses nested async blocks inside other blocks", async () => {
		const { stats, compilation } = await build({
			"index.js": `require.ensure([], function (require) {
				require("./a");
				import(/* webpackChunkName: "inner" */ "./b");
			}, "ens");`,
			"a.js": "module.exports = 'a';",
			"b.js": "module.exports = 'b';"
		});
		expect(stats.hasErrors()).toBe(false);
		const contents = getChunkContents(compilation);
		expect(contents.main).toEqual(["index.js"]);
		expect(contents.ens).toEqual(["a.js"]);
		expect(contents.inner).toEqual(["b.js"]);
	});

	it("processes multiple async blocks in the same module", async () => {
		const { stats, compilation } = await build({
			"index.js": `
				import(/* webpackChunkName: "x" */ "./x");
				import(/* webpackChunkName: "y" */ "./y");
				import(/* webpackChunkName: "z" */ "./z");
			`,
			"x.js": "module.exports = 'x';",
			"y.js": "module.exports = 'y';",
			"z.js": "module.exports = 'z';"
		});
		expect(stats.hasErrors()).toBe(false);
		const contents = getChunkContents(compilation);
		expect(contents.main).toEqual(["index.js"]);
		expect(contents.x).toEqual(["x.js"]);
		expect(contents.y).toEqual(["y.js"]);
		expect(contents.z).toEqual(["z.js"]);
		expect(compilation.chunkGroups.length).toBe(4);
	});

	it("records ordering of chunk group children from the entry", async () => {
		const { compilation } = await build({
			"index.js": 'import(/* webpackChunkName: "child" */ "./child");',
			"child.js": "module.exports = 1;"
		});
		const entrypoint = compilation.entrypoints.get("main");
		const children = entrypoint.getChildren();
		expect(children.length).toBe(1);
		expect(children[0].name).toBe("child");
		expect(children[0].getParents()).toContain(entrypoint);
	});
});
