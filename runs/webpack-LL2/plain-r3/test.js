const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const createdDirs = [];

const writeProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL2-"));
	createdDirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const compile = (dir, entry) =>
	new Promise((resolve, reject) => {
		const compiler = webpack(
			{
				mode: "development",
				devtool: false,
				context: dir,
				entry,
				output: { path: path.join(dir, "dist") },
				optimization: { splitChunks: false, runtimeChunk: false }
			},
			(err, stats) => {
				if (err) return reject(err);
				if (stats.hasErrors()) {
					return reject(new Error(stats.toString({ all: false, errors: true })));
				}
				resolve(stats.compilation);
			}
		);
		if (!compiler) reject(new Error("no compiler"));
	});

const findModule = (compilation, dir, name) => {
	const file = path.join(dir, name);
	const m = Array.from(compilation.modules).find((mod) => mod.resource === file);
	if (!m) throw new Error(`module ${name} not found`);
	return m;
};

afterAll(() => {
	for (const dir of createdDirs) {
		try {
			fs.rmSync(dir, { recursive: true, force: true });
		} catch (_err) {
			// ignore
		}
	}
});

describe("buildChunkGraph processQueue", () => {
	it("connects the entry module and its dependencies to the entry chunk", async () => {
		const dir = writeProject({
			"entry.js": 'require("./a"); require("./b");',
			"a.js": "module.exports = 1;",
			"b.js": "module.exports = 2;"
		});
		const compilation = await compile(dir, { main: path.join(dir, "entry.js") });
		const { chunkGraph } = compilation;
		const chunk = compilation.entrypoints.get("main").chunks[0];
		const entry = findModule(compilation, dir, "entry.js");
		const a = findModule(compilation, dir, "a.js");
		const b = findModule(compilation, dir, "b.js");

		expect(chunkGraph.isModuleInChunk(entry, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(a, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(b, chunk)).toBe(true);
		expect(chunkGraph.getNumberOfEntryModules(chunk)).toBe(1);
		expect(chunkGraph.isEntryModuleInChunk(entry, chunk)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(a, chunk)).toBe(false);
	});

	it("assigns pre-order and post-order indices", async () => {
		const dir = writeProject({
			"entry.js": 'require("./a"); require("./b");',
			"a.js": "module.exports = 1;",
			"b.js": "module.exports = 2;"
		});
		const compilation = await compile(dir, { main: path.join(dir, "entry.js") });
		const { moduleGraph } = compilation;
		const entrypoint = compilation.entrypoints.get("main");
		const entry = findModule(compilation, dir, "entry.js");
		const a = findModule(compilation, dir, "a.js");
		const b = findModule(compilation, dir, "b.js");

		expect(moduleGraph.getPreOrderIndex(entry)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(2);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(b)).toBe(1);
		expect(moduleGraph.getPostOrderIndex(entry)).toBe(2);

		expect(entrypoint.getModulePreOrderIndex(entry)).toBe(0);
		expect(entrypoint.getModulePreOrderIndex(a)).toBe(1);
		expect(entrypoint.getModulePreOrderIndex(b)).toBe(2);
		expect(entrypoint.getModulePostOrderIndex(a)).toBe(0);
		expect(entrypoint.getModulePostOrderIndex(b)).toBe(1);
		expect(entrypoint.getModulePostOrderIndex(entry)).toBe(2);
	});

	it("handles circular dependencies without looping and visits each module once", async () => {
		const dir = writeProject({
			"entry.js": 'require("./a");',
			"a.js": 'require("./b"); module.exports = 1;',
			"b.js": 'require("./a"); module.exports = 2;'
		});
		const compilation = await compile(dir, { main: path.join(dir, "entry.js") });
		const { moduleGraph } = compilation;
		const entry = findModule(compilation, dir, "entry.js");
		const a = findModule(compilation, dir, "a.js");
		const b = findModule(compilation, dir, "b.js");

		expect(moduleGraph.getPreOrderIndex(entry)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(2);
		expect(moduleGraph.getPostOrderIndex(b)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPostOrderIndex(entry)).toBe(2);
	});

	it("places async dependencies into a separate chunk", async () => {
		const dir = writeProject({
			"entry.js": 'import(/* webpackChunkName: "async" */ "./a");',
			"a.js": 'require("./b"); module.exports = 1;',
			"b.js": "module.exports = 2;"
		});
		const compilation = await compile(dir, { main: path.join(dir, "entry.js") });
		const { chunkGraph } = compilation;
		const entryChunk = compilation.entrypoints.get("main").chunks[0];
		const asyncGroup = compilation.namedChunkGroups.get("async");
		const asyncChunk = asyncGroup.chunks[0];
		const a = findModule(compilation, dir, "a.js");
		const b = findModule(compilation, dir, "b.js");

		expect(asyncChunk).not.toBe(entryChunk);
		expect(chunkGraph.isModuleInChunk(a, asyncChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(b, asyncChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(a, entryChunk)).toBe(false);
		expect(chunkGraph.isModuleInChunk(b, entryChunk)).toBe(false);
		expect(chunkGraph.getNumberOfEntryModules(asyncChunk)).toBe(0);

		expect(asyncGroup.getModulePreOrderIndex(a)).toBe(0);
		expect(asyncGroup.getModulePreOrderIndex(b)).toBe(1);
		expect(asyncGroup.getModulePostOrderIndex(b)).toBe(0);
		expect(asyncGroup.getModulePostOrderIndex(a)).toBe(1);
	});

	it("skips modules that are already in the chunk", async () => {
		const dir = writeProject({
			"entry.js": 'require("./a"); import(/* webpackChunkName: "async" */ "./a");',
			"a.js": "module.exports = 1;"
		});
		const compilation = await compile(dir, { main: path.join(dir, "entry.js") });
		const { chunkGraph } = compilation;
		const entryChunk = compilation.entrypoints.get("main").chunks[0];
		const a = findModule(compilation, dir, "a.js");

		expect(chunkGraph.isModuleInChunk(a, entryChunk)).toBe(true);
		expect(chunkGraph.getNumberOfModuleChunks(a)).toBe(1);
	});

	it("adds a shared module to the chunk of every entry", async () => {
		const dir = writeProject({
			"e1.js": 'require("./shared");',
			"e2.js": 'require("./shared");',
			"shared.js": "module.exports = 1;"
		});
		const compilation = await compile(dir, {
			e1: path.join(dir, "e1.js"),
			e2: path.join(dir, "e2.js")
		});
		const { chunkGraph, moduleGraph } = compilation;
		const shared = findModule(compilation, dir, "shared.js");
		const ep1 = compilation.entrypoints.get("e1");
		const ep2 = compilation.entrypoints.get("e2");

		expect(chunkGraph.isModuleInChunk(shared, ep1.chunks[0])).toBe(true);
		expect(chunkGraph.isModuleInChunk(shared, ep2.chunks[0])).toBe(true);
		expect(chunkGraph.getNumberOfModuleChunks(shared)).toBe(2);

		expect(ep1.getModulePreOrderIndex(shared)).toBe(1);
		expect(ep2.getModulePreOrderIndex(shared)).toBe(1);
		expect(ep1.getModulePostOrderIndex(shared)).toBe(0);
		expect(ep2.getModulePostOrderIndex(shared)).toBe(0);

		// module graph indices are assigned only once (first visit wins)
		expect(moduleGraph.getPreOrderIndex(shared)).toBeDefined();
		expect(moduleGraph.getPostOrderIndex(shared)).toBeDefined();
	});

	it("assigns unique global indices to all modules", async () => {
		const dir = writeProject({
			"e1.js": 'require("./shared"); require("./x");',
			"e2.js": 'require("./shared");',
			"shared.js": "module.exports = 1;",
			"x.js": "module.exports = 2;"
		});
		const compilation = await compile(dir, {
			e1: path.join(dir, "e1.js"),
			e2: path.join(dir, "e2.js")
		});
		const { moduleGraph } = compilation;
		const modules = Array.from(compilation.modules);
		const pre = modules.map((m) => moduleGraph.getPreOrderIndex(m));
		const post = modules.map((m) => moduleGraph.getPostOrderIndex(m));

		expect(pre.every((i) => typeof i === "number")).toBe(true);
		expect(post.every((i) => typeof i === "number")).toBe(true);
		expect(new Set(pre).size).toBe(modules.length);
		expect(new Set(post).size).toBe(modules.length);
		expect(Math.min(...pre)).toBe(0);
		expect(Math.max(...pre)).toBe(modules.length - 1);
		expect(Math.min(...post)).toBe(0);
		expect(Math.max(...post)).toBe(modules.length - 1);
	});
});
