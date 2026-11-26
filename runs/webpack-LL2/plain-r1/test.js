const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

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

const build = (dir, entry) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			context: dir,
			entry,
			devtool: false,
			output: { path: path.join(dir, "dist") }
		});
		compiler.run((err, stats) => {
			if (err) return reject(err);
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(stats);
			});
		});
	});

const findModule = (compilation, dir, name) => {
	const resource = path.join(dir, name);
	for (const m of compilation.modules) {
		if (m.resource === resource) return m;
	}
	throw new Error(`module ${name} not found`);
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
	it("assigns pre and post order indices in dependency order", async () => {
		const dir = createProject({
			"index.js": "require('./a'); require('./b');",
			"a.js": "require('./c');",
			"b.js": "module.exports = 1;",
			"c.js": "module.exports = 2;"
		});
		const stats = await build(dir, "./index.js");
		expect(stats.hasErrors()).toBe(false);
		const { compilation } = stats;
		const mg = compilation.moduleGraph;
		const m = {};
		for (const n of ["index", "a", "b", "c"]) {
			m[n] = findModule(compilation, dir, `${n}.js`);
		}

		const pre = (x) => mg.getPreOrderIndex(m[x]);
		const post = (x) => mg.getPostOrderIndex(m[x]);

		expect(pre("index")).toBe(0);
		expect(pre("a")).toBeLessThan(pre("c"));
		expect(pre("index")).toBeLessThan(pre("a"));
		expect(pre("index")).toBeLessThan(pre("b"));

		expect(post("c")).toBeLessThan(post("a"));
		expect(post("a")).toBeLessThan(post("index"));
		expect(post("b")).toBeLessThan(post("index"));
		expect(post("index")).toBe(3);

		const pres = Object.keys(m).map(pre);
		const posts = Object.keys(m).map(post);
		expect(new Set(pres).size).toBe(4);
		expect(new Set(posts).size).toBe(4);
		expect([...pres].sort()).toEqual([0, 1, 2, 3]);
		expect([...posts].sort()).toEqual([0, 1, 2, 3]);
	});

	it("sets chunk group indices on the entrypoint", async () => {
		const dir = createProject({
			"index.js": "require('./a');",
			"a.js": "module.exports = 1;"
		});
		const stats = await build(dir, "./index.js");
		const { compilation } = stats;
		const entrypoint = compilation.entrypoints.get("main");
		const index = findModule(compilation, dir, "index.js");
		const a = findModule(compilation, dir, "a.js");

		expect(entrypoint.getModulePreOrderIndex(index)).toBe(0);
		expect(entrypoint.getModulePreOrderIndex(a)).toBe(1);
		expect(entrypoint.getModulePostOrderIndex(a)).toBe(0);
		expect(entrypoint.getModulePostOrderIndex(index)).toBe(1);
	});

	it("connects entry module and modules to the entry chunk", async () => {
		const dir = createProject({
			"index.js": "require('./a');",
			"a.js": "module.exports = 1;"
		});
		const stats = await build(dir, "./index.js");
		const { compilation } = stats;
		const { chunkGraph } = compilation;
		const index = findModule(compilation, dir, "index.js");
		const a = findModule(compilation, dir, "a.js");
		const chunk = compilation.entrypoints.get("main").getEntrypointChunk();

		expect(chunkGraph.isModuleInChunk(index, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(a, chunk)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(index, chunk)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(a, chunk)).toBe(false);
		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(2);
	});

	it("puts async modules into a separate chunk", async () => {
		const dir = createProject({
			"index.js": "require('./shared'); import('./async');",
			"async.js": "require('./shared'); require('./only-async');",
			"shared.js": "module.exports = 1;",
			"only-async.js": "module.exports = 2;"
		});
		const stats = await build(dir, "./index.js");
		expect(stats.hasErrors()).toBe(false);
		const { compilation } = stats;
		const { chunkGraph } = compilation;
		const index = findModule(compilation, dir, "index.js");
		const asyncMod = findModule(compilation, dir, "async.js");
		const shared = findModule(compilation, dir, "shared.js");
		const onlyAsync = findModule(compilation, dir, "only-async.js");
		const mainChunk = compilation.entrypoints.get("main").getEntrypointChunk();

		expect(compilation.chunks.size).toBe(2);
		const asyncChunk = [...compilation.chunks].find((c) => c !== mainChunk);

		expect(chunkGraph.isModuleInChunk(index, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(shared, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(asyncMod, mainChunk)).toBe(false);
		expect(chunkGraph.isModuleInChunk(asyncMod, asyncChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(onlyAsync, asyncChunk)).toBe(true);
		// already available from parent chunk
		expect(chunkGraph.isModuleInChunk(shared, asyncChunk)).toBe(false);

		const mg = compilation.moduleGraph;
		expect(mg.getPreOrderIndex(shared)).not.toBeUndefined();
		expect(mg.getPostOrderIndex(asyncMod)).not.toBeUndefined();
	});

	it("adds a shared module to each entry chunk but indexes it once globally", async () => {
		const dir = createProject({
			"e1.js": "require('./shared');",
			"e2.js": "require('./shared');",
			"shared.js": "module.exports = 1;"
		});
		const stats = await build(dir, { one: "./e1.js", two: "./e2.js" });
		expect(stats.hasErrors()).toBe(false);
		const { compilation } = stats;
		const { chunkGraph, moduleGraph } = compilation;
		const shared = findModule(compilation, dir, "shared.js");
		const e1 = findModule(compilation, dir, "e1.js");
		const e2 = findModule(compilation, dir, "e2.js");
		const ep1 = compilation.entrypoints.get("one");
		const ep2 = compilation.entrypoints.get("two");

		expect(chunkGraph.isModuleInChunk(shared, ep1.getEntrypointChunk())).toBe(
			true
		);
		expect(chunkGraph.isModuleInChunk(shared, ep2.getEntrypointChunk())).toBe(
			true
		);
		expect(chunkGraph.getNumberOfModuleChunks(shared)).toBe(2);

		// per chunk group indices start at 0
		expect(ep1.getModulePreOrderIndex(e1)).toBe(0);
		expect(ep2.getModulePreOrderIndex(e2)).toBe(0);
		expect(ep1.getModulePreOrderIndex(shared)).toBe(1);
		expect(ep2.getModulePreOrderIndex(shared)).toBe(1);

		// global indices are unique across modules
		const pres = [e1, e2, shared].map((m) => moduleGraph.getPreOrderIndex(m));
		const posts = [e1, e2, shared].map((m) => moduleGraph.getPostOrderIndex(m));
		expect(new Set(pres).size).toBe(3);
		expect(new Set(posts).size).toBe(3);
	});

	it("handles circular dependencies without looping", async () => {
		const dir = createProject({
			"index.js": "require('./a');",
			"a.js": "require('./b'); exports.a = 1;",
			"b.js": "require('./a'); exports.b = 1;"
		});
		const stats = await build(dir, "./index.js");
		expect(stats.hasErrors()).toBe(false);
		const { compilation } = stats;
		const mg = compilation.moduleGraph;
		const mods = ["index", "a", "b"].map((n) =>
			findModule(compilation, dir, `${n}.js`)
		);
		expect(mods.map((m) => mg.getPreOrderIndex(m))).toEqual([0, 1, 2]);
		expect(mods.map((m) => mg.getPostOrderIndex(m))).toEqual([2, 1, 0]);
	});
});
