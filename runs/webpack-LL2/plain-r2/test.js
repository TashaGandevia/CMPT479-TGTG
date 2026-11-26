"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

jest.setTimeout(60000);

const tmpDirs = [];

const createProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL2-"));
	tmpDirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		const file = path.join(dir, name);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, content);
	}
	return dir;
};

const build = (dir, entry, extra = {}) =>
	new Promise((resolve, reject) => {
		const compiler = webpack(
			{
				mode: "development",
				devtool: false,
				context: dir,
				entry,
				output: { path: path.join(dir, "dist") },
				optimization: { concatenateModules: false, usedExports: false },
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
		expect(compiler).toBeTruthy();
	});

const findModule = (compilation, name) => {
	for (const m of compilation.modules) {
		if (m.resource && m.resource.endsWith(name)) return m;
	}
	throw new Error(`Module ${name} not found`);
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

describe("buildChunkGraph processQueue", () => {
	it("connects the entry module to the entry chunk and as entry module", async () => {
		const dir = createProject({
			"index.js": "import './a'; export default 1;",
			"a.js": "export default 2;"
		});
		const compilation = await build(dir, "./index.js");
		const { chunkGraph } = compilation;
		const index = findModule(compilation, "index.js");
		const a = findModule(compilation, "a.js");
		expect(compilation.chunks.size).toBe(1);
		const chunk = [...compilation.chunks][0];
		expect(chunkGraph.isEntryModule(index)).toBe(true);
		expect(chunkGraph.isEntryModule(a)).toBe(false);
		expect(chunkGraph.getNumberOfEntryModules(chunk)).toBe(1);
		expect(chunkGraph.isModuleInChunk(index, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(a, chunk)).toBe(true);
	});

	it("assigns pre-order and post-order indices depth first", async () => {
		const dir = createProject({
			"index.js": "import './a'; import './b'; export default 1;",
			"a.js": "import './c'; export default 2;",
			"b.js": "export default 3;",
			"c.js": "export default 4;"
		});
		const compilation = await build(dir, "./index.js");
		const { moduleGraph } = compilation;
		const index = findModule(compilation, "index.js");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		const c = findModule(compilation, "c.js");

		expect(moduleGraph.getPreOrderIndex(index)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPreOrderIndex(c)).toBe(2);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(3);

		expect(moduleGraph.getPostOrderIndex(c)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPostOrderIndex(b)).toBe(2);
		expect(moduleGraph.getPostOrderIndex(index)).toBe(3);
	});

	it("sets chunk group indices for modules", async () => {
		const dir = createProject({
			"index.js": "import './a'; export default 1;",
			"a.js": "export default 2;"
		});
		const compilation = await build(dir, "./index.js");
		const index = findModule(compilation, "index.js");
		const a = findModule(compilation, "a.js");
		const entrypoint = compilation.entrypoints.get("main");
		expect(entrypoint.getModulePreOrderIndex(index)).toBe(0);
		expect(entrypoint.getModulePreOrderIndex(a)).toBe(1);
		expect(entrypoint.getModulePostOrderIndex(a)).toBe(0);
		expect(entrypoint.getModulePostOrderIndex(index)).toBe(1);
	});

	it("processes a module imported multiple times only once per chunk", async () => {
		const dir = createProject({
			"index.js": "import './a'; import './b'; export default 1;",
			"a.js": "import './c'; export default 2;",
			"b.js": "import './c'; export default 3;",
			"c.js": "export default 4;"
		});
		const compilation = await build(dir, "./index.js");
		const { chunkGraph, moduleGraph } = compilation;
		const c = findModule(compilation, "c.js");
		const chunk = [...compilation.chunks][0];
		expect(chunkGraph.getNumberOfModuleChunks(c)).toBe(1);
		expect(chunkGraph.isModuleInChunk(c, chunk)).toBe(true);
		expect(chunkGraph.getChunkModulesIterable(chunk)).toBeTruthy();
		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(4);

		const pre = [...compilation.modules]
			.map((m) => moduleGraph.getPreOrderIndex(m))
			.sort((x, y) => x - y);
		const post = [...compilation.modules]
			.map((m) => moduleGraph.getPostOrderIndex(m))
			.sort((x, y) => x - y);
		expect(pre).toEqual([0, 1, 2, 3]);
		expect(post).toEqual([0, 1, 2, 3]);
	});

	it("processes async blocks into separate chunks", async () => {
		const dir = createProject({
			"index.js": "import('./async'); export default 1;",
			"async.js": "import './dep'; export default 2;",
			"dep.js": "export default 3;"
		});
		const compilation = await build(dir, "./index.js");
		const { chunkGraph } = compilation;
		expect(compilation.chunks.size).toBe(2);
		expect(compilation.chunkGroups.length).toBe(2);
		const index = findModule(compilation, "index.js");
		const asyncModule = findModule(compilation, "async.js");
		const dep = findModule(compilation, "dep.js");

		const [asyncChunk] = chunkGraph.getModuleChunks(asyncModule);
		expect(chunkGraph.isModuleInChunk(index, asyncChunk)).toBe(false);
		expect(chunkGraph.isModuleInChunk(dep, asyncChunk)).toBe(true);
		expect(chunkGraph.getNumberOfEntryModules(asyncChunk)).toBe(0);

		const asyncGroup = asyncChunk.groupsIterable.values().next().value;
		expect(asyncGroup.getModulePreOrderIndex(asyncModule)).toBe(0);
		expect(asyncGroup.getModulePreOrderIndex(dep)).toBe(1);
		expect(asyncGroup.getModulePostOrderIndex(dep)).toBe(0);
		expect(asyncGroup.getModulePostOrderIndex(asyncModule)).toBe(1);
	});

	it("skips modules already available from parent chunks in async chunks", async () => {
		const dir = createProject({
			"index.js": "import './shared'; import('./async'); export default 1;",
			"async.js": "import './shared'; export default 2;",
			"shared.js": "export default 3;"
		});
		const compilation = await build(dir, "./index.js");
		const { chunkGraph } = compilation;
		const shared = findModule(compilation, "shared.js");
		const asyncModule = findModule(compilation, "async.js");
		const [asyncChunk] = chunkGraph.getModuleChunks(asyncModule);
		expect(chunkGraph.isModuleInChunk(shared, asyncChunk)).toBe(false);
		expect(chunkGraph.getNumberOfModuleChunks(shared)).toBe(1);
	});

	it("handles multiple entries sharing a module", async () => {
		const dir = createProject({
			"one.js": "import './common'; export default 1;",
			"two.js": "import './common'; export default 2;",
			"common.js": "export default 3;"
		});
		const compilation = await build(dir, {
			one: "./one.js",
			two: "./two.js"
		});
		const { chunkGraph, moduleGraph } = compilation;
		const common = findModule(compilation, "common.js");
		const one = findModule(compilation, "one.js");
		const two = findModule(compilation, "two.js");
		expect(compilation.chunks.size).toBe(2);
		expect(chunkGraph.getNumberOfModuleChunks(common)).toBe(2);
		expect(chunkGraph.isEntryModule(one)).toBe(true);
		expect(chunkGraph.isEntryModule(two)).toBe(true);

		for (const name of ["one", "two"]) {
			const ep = compilation.entrypoints.get(name);
			expect(ep.getModulePreOrderIndex(common)).toBe(1);
			expect(ep.getModulePostOrderIndex(common)).toBe(0);
		}
		// global indices are only set once per module
		const pre = [...compilation.modules]
			.map((m) => moduleGraph.getPreOrderIndex(m))
			.sort((x, y) => x - y);
		expect(pre).toEqual([0, 1, 2]);
		const post = [...compilation.modules]
			.map((m) => moduleGraph.getPostOrderIndex(m))
			.sort((x, y) => x - y);
		expect(post).toEqual([0, 1, 2]);
	});

	it("handles circular imports without looping forever", async () => {
		const dir = createProject({
			"index.js": "import './a'; export default 1;",
			"a.js": "import './b'; export default 2;",
			"b.js": "import './a'; export default 3;"
		});
		const compilation = await build(dir, "./index.js");
		const { moduleGraph } = compilation;
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		const index = findModule(compilation, "index.js");
		expect(moduleGraph.getPreOrderIndex(index)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(2);
		expect(moduleGraph.getPostOrderIndex(b)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPostOrderIndex(index)).toBe(2);
	});
});
