const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL1-"));
let counter = 0;

const createProject = (files) => {
	const dir = path.join(tmpRoot, `p${counter++}`);
	fs.mkdirSync(dir, { recursive: true });
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const build = (files, entry = { main: "./index.js" }, extra = {}) => {
	const dir = createProject(files);
	return new Promise((resolve, reject) => {
		webpack(
			{
				context: dir,
				mode: "none",
				devtool: false,
				entry,
				output: { path: path.join(dir, "dist") },
				optimization: {
					splitChunks: false,
					concatenateModules: false,
					usedExports: false,
					sideEffects: false,
					runtimeChunk: false
				},
				...extra
			},
			(err, stats) => {
				if (err) return reject(err);
				if (stats.hasErrors()) {
					return reject(new Error(stats.toString({ all: false, errors: true })));
				}
				resolve(stats.compilation);
			}
		);
	});
};

const moduleNames = (compilation, chunk) =>
	Array.from(compilation.chunkGraph.getChunkModulesIterable(chunk))
		.filter((m) => m.resource)
		.map((m) => path.basename(m.resource))
		.sort();

const chunkByName = (compilation, name) =>
	Array.from(compilation.chunks).find((c) => c.name === name);

const chunksContaining = (compilation, file) =>
	Array.from(compilation.chunks).filter((c) =>
		moduleNames(compilation, c).includes(file)
	);

afterAll(() => {
	fs.rmSync(tmpRoot, { recursive: true, force: true });
});

describe("processBlock (via buildChunkGraph)", () => {
	jest.setTimeout(60000);

	it("adds all statically referenced modules to the entry chunk", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; import "./b";',
			"a.js": 'import "./c"; export default 1;',
			"b.js": "export default 2;",
			"c.js": "export default 3;"
		});
		expect(compilation.chunks.size).toBe(1);
		const main = chunkByName(compilation, "main");
		expect(moduleNames(compilation, main)).toEqual([
			"a.js",
			"b.js",
			"c.js",
			"index.js"
		]);
	});

	it("creates a separate chunk for an async block with its own modules", async () => {
		const compilation = await build({
			"index.js": 'import("./async");',
			"async.js": 'import "./dep"; export default 1;',
			"dep.js": "export default 2;"
		});
		expect(compilation.chunks.size).toBe(2);
		const main = chunkByName(compilation, "main");
		expect(moduleNames(compilation, main)).toEqual(["index.js"]);
		const asyncChunk = Array.from(compilation.chunks).find((c) => c !== main);
		expect(moduleNames(compilation, asyncChunk)).toEqual([
			"async.js",
			"dep.js"
		]);
	});

	it("skips modules already available from parent chunks in async chunks", async () => {
		const compilation = await build({
			"index.js": 'import "./shared"; import("./async");',
			"async.js": 'import "./shared"; import "./own"; export default 1;',
			"shared.js": "export default 1;",
			"own.js": "export default 2;"
		});
		const main = chunkByName(compilation, "main");
		expect(moduleNames(compilation, main)).toEqual(["index.js", "shared.js"]);
		expect(chunksContaining(compilation, "shared.js")).toEqual([main]);
		const asyncChunk = Array.from(compilation.chunks).find(
			(c) => c !== main && moduleNames(compilation, c).includes("async.js")
		);
		expect(asyncChunk).toBeDefined();
		expect(moduleNames(compilation, asyncChunk)).toEqual([
			"async.js",
			"own.js"
		]);
	});

	it("handles nested async blocks", async () => {
		const compilation = await build({
			"index.js": 'import("./level1");',
			"level1.js": 'import("./level2"); export default 1;',
			"level2.js": "export default 2;"
		});
		expect(compilation.chunks.size).toBe(3);
		const main = chunkByName(compilation, "main");
		expect(moduleNames(compilation, main)).toEqual(["index.js"]);
		const l1 = chunksContaining(compilation, "level1.js");
		const l2 = chunksContaining(compilation, "level2.js");
		expect(l1).toHaveLength(1);
		expect(l2).toHaveLength(1);
		expect(l1[0]).not.toBe(l2[0]);
		expect(moduleNames(compilation, l1[0])).toEqual(["level1.js"]);
		expect(moduleNames(compilation, l2[0])).toEqual(["level2.js"]);
	});

	it("handles multiple async blocks in a single module", async () => {
		const compilation = await build({
			"index.js": 'import("./x"); import("./y");',
			"x.js": "export default 1;",
			"y.js": "export default 2;"
		});
		expect(compilation.chunks.size).toBe(3);
		expect(chunksContaining(compilation, "x.js")).toHaveLength(1);
		expect(chunksContaining(compilation, "y.js")).toHaveLength(1);
		expect(chunksContaining(compilation, "x.js")[0]).not.toBe(
			chunksContaining(compilation, "y.js")[0]
		);
	});

	it("handles circular dependencies without duplicating modules", async () => {
		const compilation = await build({
			"index.js": 'import "./a";',
			"a.js": 'import "./b"; export default 1;',
			"b.js": 'import "./a"; export default 2;'
		});
		const main = chunkByName(compilation, "main");
		expect(moduleNames(compilation, main)).toEqual([
			"a.js",
			"b.js",
			"index.js"
		]);
		expect(chunksContaining(compilation, "a.js")).toHaveLength(1);
	});

	it("assigns correct pre-order indices following import order", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; import "./b"; import "./c";',
			"a.js": "export default 1;",
			"b.js": "export default 2;",
			"c.js": "export default 3;"
		});
		const byName = {};
		for (const m of compilation.modules) {
			if (m.resource) {
				byName[path.basename(m.resource)] = compilation.moduleGraph.getPreOrderIndex(m);
			}
		}
		expect(byName["index.js"]).toBeLessThan(byName["a.js"]);
		expect(byName["a.js"]).toBeLessThan(byName["b.js"]);
		expect(byName["b.js"]).toBeLessThan(byName["c.js"]);
	});

	it("does not place a statically available module into the async chunk when the async module is itself in the parent", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; import("./a");',
			"a.js": "export default 1;"
		});
		expect(chunksContaining(compilation, "a.js")).toHaveLength(1);
		expect(chunksContaining(compilation, "a.js")[0].name).toBe("main");
	});

	it("builds separate chunks for multiple entries sharing modules", async () => {
		const compilation = await build(
			{
				"e1.js": 'import "./shared"; import "./one";',
				"e2.js": 'import "./shared"; import "./two";',
				"shared.js": "export default 1;",
				"one.js": "export default 2;",
				"two.js": "export default 3;"
			},
			{ e1: "./e1.js", e2: "./e2.js" }
		);
		expect(moduleNames(compilation, chunkByName(compilation, "e1"))).toEqual([
			"e1.js",
			"one.js",
			"shared.js"
		]);
		expect(moduleNames(compilation, chunkByName(compilation, "e2"))).toEqual([
			"e2.js",
			"shared.js",
			"two.js"
		]);
	});

	it("includes modules that are only available through a dependOn entry only once", async () => {
		const compilation = await build(
			{
				"base.js": 'import "./shared"; export default 1;',
				"app.js": 'import "./shared"; import "./own";',
				"shared.js": "export default 1;",
				"own.js": "export default 2;"
			},
			{
				base: "./base.js",
				app: { import: "./app.js", dependOn: "base" }
			}
		);
		expect(moduleNames(compilation, chunkByName(compilation, "base"))).toEqual([
			"base.js",
			"shared.js"
		]);
		expect(moduleNames(compilation, chunkByName(compilation, "app"))).toEqual([
			"app.js",
			"own.js"
		]);
	});

	it("handles CommonJS require and require.ensure blocks", async () => {
		const compilation = await build({
			"index.js":
				'require("./a"); require.ensure([], function(require) { require("./lazy"); });',
			"a.js": "module.exports = 1;",
			"lazy.js": "module.exports = 2;"
		});
		const main = chunkByName(compilation, "main");
		expect(moduleNames(compilation, main)).toEqual(["a.js", "index.js"]);
		const lazy = chunksContaining(compilation, "lazy.js");
		expect(lazy).toHaveLength(1);
		expect(lazy[0]).not.toBe(main);
	});

	it("handles modules without any referenced modules or blocks", async () => {
		const compilation = await build({
			"index.js": "export default 1;"
		});
		expect(compilation.chunks.size).toBe(1);
		expect(
			moduleNames(compilation, chunkByName(compilation, "main"))
		).toEqual(["index.js"]);
	});

	it("reuses the same chunk for the same async module imported from several places", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; import("./lazy");',
			"a.js": 'import("./lazy"); export default 1;',
			"lazy.js": "export default 1;"
		});
		expect(chunksContaining(compilation, "lazy.js")).toHaveLength(1);
	});
});
