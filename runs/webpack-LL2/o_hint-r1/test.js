const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const tmpDirs = [];

const createProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL2-"));
	tmpDirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const run = (dir, entry = { main: "./index.js" }, extra = {}) =>
	new Promise((resolve, reject) => {
		webpack(
			{
				context: dir,
				mode: "development",
				devtool: false,
				target: "node",
				entry,
				output: { path: path.join(dir, "dist") },
				optimization: {
					concatenateModules: false,
					sideEffects: false,
					usedExports: false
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

const findModule = (compilation, file) =>
	Array.from(compilation.modules).find(
		(m) => m.resource && path.basename(m.resource) === file
	);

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
	it("connects modules to the chunk and the entry module to the entrypoint", async () => {
		const dir = createProject({
			"index.js": 'import "./a"; import "./b";',
			"a.js": 'import "./c"; export default 1;',
			"b.js": "export default 2;",
			"c.js": "export default 3;"
		});
		const compilation = await run(dir);
		const { chunkGraph } = compilation;
		const chunk = compilation.namedChunks.get("main");
		for (const file of ["index.js", "a.js", "b.js", "c.js"]) {
			const m = findModule(compilation, file);
			expect(m).toBeDefined();
			expect(chunkGraph.isModuleInChunk(m, chunk)).toBe(true);
		}
		expect(chunkGraph.getNumberOfEntryModules(chunk)).toBe(1);
		const entryModules = Array.from(chunkGraph.getChunkEntryModulesIterable(chunk));
		expect(entryModules).toEqual([findModule(compilation, "index.js")]);
	});

	it("assigns pre-order indices in depth-first order", async () => {
		const dir = createProject({
			"index.js": 'import "./a"; import "./b";',
			"a.js": 'import "./c"; export default 1;',
			"b.js": "export default 2;",
			"c.js": "export default 3;"
		});
		const compilation = await run(dir);
		const mg = compilation.moduleGraph;
		const pre = (f) => mg.getPreOrderIndex(findModule(compilation, f));
		expect(pre("index.js")).toBe(0);
		expect(pre("index.js")).toBeLessThan(pre("a.js"));
		expect(pre("a.js")).toBeLessThan(pre("c.js"));
		expect(pre("c.js")).toBeLessThan(pre("b.js"));
	});

	it("assigns post-order indices with dependencies before dependents", async () => {
		const dir = createProject({
			"index.js": 'import "./a"; import "./b";',
			"a.js": 'import "./c"; export default 1;',
			"b.js": "export default 2;",
			"c.js": "export default 3;"
		});
		const compilation = await run(dir);
		const mg = compilation.moduleGraph;
		const post = (f) => mg.getPostOrderIndex(findModule(compilation, f));
		expect(post("c.js")).toBe(0);
		expect(post("c.js")).toBeLessThan(post("a.js"));
		expect(post("a.js")).toBeLessThan(post("b.js"));
		expect(post("b.js")).toBeLessThan(post("index.js"));
	});

	it("sets chunk group order indices consistent with the module graph", async () => {
		const dir = createProject({
			"index.js": 'import "./a"; import "./b";',
			"a.js": 'import "./c"; export default 1;',
			"b.js": "export default 2;",
			"c.js": "export default 3;"
		});
		const compilation = await run(dir);
		const entrypoint = compilation.entrypoints.get("main");
		const mg = compilation.moduleGraph;
		for (const file of ["index.js", "a.js", "b.js", "c.js"]) {
			const m = findModule(compilation, file);
			expect(entrypoint.getModulePreOrderIndex(m)).toBe(mg.getPreOrderIndex(m));
			expect(entrypoint.getModulePostOrderIndex(m)).toBe(
				mg.getPostOrderIndex(m)
			);
		}
	});

	it("assigns unique, contiguous indices to every module", async () => {
		const dir = createProject({
			"index.js": 'import "./a"; import "./b";',
			"a.js": 'import "./c"; export default 1;',
			"b.js": 'import "./c"; export default 2;',
			"c.js": "export default 3;"
		});
		const compilation = await run(dir);
		const mg = compilation.moduleGraph;
		const modules = Array.from(compilation.modules);
		const pre = modules.map((m) => mg.getPreOrderIndex(m)).sort((a, b) => a - b);
		const post = modules
			.map((m) => mg.getPostOrderIndex(m))
			.sort((a, b) => a - b);
		const expected = modules.map((_, i) => i);
		expect(pre).toEqual(expected);
		expect(post).toEqual(expected);
	});

	it("terminates on circular dependencies and visits each module once", async () => {
		const dir = createProject({
			"index.js": 'import "./a";',
			"a.js": 'import "./b"; export default 1;',
			"b.js": 'import "./a"; export default 2;'
		});
		const compilation = await run(dir);
		const mg = compilation.moduleGraph;
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		const index = findModule(compilation, "index.js");
		expect(mg.getPreOrderIndex(index)).toBe(0);
		expect(mg.getPreOrderIndex(a)).toBe(1);
		expect(mg.getPreOrderIndex(b)).toBe(2);
		expect(mg.getPostOrderIndex(b)).toBe(0);
		expect(mg.getPostOrderIndex(a)).toBe(1);
		expect(mg.getPostOrderIndex(index)).toBe(2);
	});

	it("places async modules into a separate chunk", async () => {
		const dir = createProject({
			"index.js": 'import("./async"); export default 1;',
			"async.js": "export default 2;"
		});
		const compilation = await run(dir);
		const { chunkGraph } = compilation;
		const main = compilation.namedChunks.get("main");
		const asyncModule = findModule(compilation, "async.js");
		expect(chunkGraph.isModuleInChunk(asyncModule, main)).toBe(false);
		const chunks = Array.from(chunkGraph.getModuleChunksIterable(asyncModule));
		expect(chunks.length).toBe(1);
		expect(chunks[0]).not.toBe(main);
		expect(chunkGraph.getNumberOfEntryModules(chunks[0])).toBe(0);
		const asyncGroup = Array.from(chunks[0].groupsIterable)[0];
		expect(asyncGroup.getModulePreOrderIndex(asyncModule)).toBe(0);
		expect(asyncGroup.getModulePostOrderIndex(asyncModule)).toBe(0);
	});

	it("skips modules already available from parent chunk in async chunks", async () => {
		const dir = createProject({
			"index.js": 'import "./shared"; import("./async");',
			"async.js": 'import "./shared"; export default 2;',
			"shared.js": "export default 3;"
		});
		const compilation = await run(dir);
		const { chunkGraph } = compilation;
		const main = compilation.namedChunks.get("main");
		const shared = findModule(compilation, "shared.js");
		const asyncModule = findModule(compilation, "async.js");
		expect(chunkGraph.isModuleInChunk(shared, main)).toBe(true);
		const asyncChunk = Array.from(
			chunkGraph.getModuleChunksIterable(asyncModule)
		)[0];
		expect(chunkGraph.isModuleInChunk(shared, asyncChunk)).toBe(false);
		expect(chunkGraph.getModuleChunks(shared)).toEqual([main]);
	});

	it("handles multiple entries sharing a module", async () => {
		const dir = createProject({
			"one.js": 'import "./shared"; export default 1;',
			"two.js": 'import "./shared"; export default 2;',
			"shared.js": "export default 3;"
		});
		const compilation = await run(dir, { one: "./one.js", two: "./two.js" });
		const { chunkGraph } = compilation;
		const shared = findModule(compilation, "shared.js");
		for (const [name, file] of [
			["one", "one.js"],
			["two", "two.js"]
		]) {
			const chunk = compilation.namedChunks.get(name);
			const entry = findModule(compilation, file);
			const ep = compilation.entrypoints.get(name);
			expect(chunkGraph.getNumberOfEntryModules(chunk)).toBe(1);
			expect(chunkGraph.isModuleInChunk(entry, chunk)).toBe(true);
			expect(chunkGraph.isModuleInChunk(shared, chunk)).toBe(true);
			expect(ep.getModulePreOrderIndex(entry)).toBe(0);
			expect(ep.getModulePreOrderIndex(shared)).toBe(1);
			expect(ep.getModulePostOrderIndex(shared)).toBe(0);
			expect(ep.getModulePostOrderIndex(entry)).toBe(1);
		}
		// shared module index is set only once in the module graph (first visit wins)
		const mg = compilation.moduleGraph;
		expect(mg.getPreOrderIndex(shared)).toBeGreaterThanOrEqual(0);
		expect(mg.getPostOrderIndex(shared)).toBeGreaterThanOrEqual(0);
	});

	it("handles a module that is both a dependency and an entry of another chunk", async () => {
		const dir = createProject({
			"one.js": 'import "./two"; export default 1;',
			"two.js": "export default 2;"
		});
		const compilation = await run(dir, { one: "./one.js", two: "./two.js" });
		const { chunkGraph } = compilation;
		const two = findModule(compilation, "two.js");
		const oneChunk = compilation.namedChunks.get("one");
		const twoChunk = compilation.namedChunks.get("two");
		expect(chunkGraph.isModuleInChunk(two, oneChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(two, twoChunk)).toBe(true);
		expect(chunkGraph.getNumberOfEntryModules(twoChunk)).toBe(1);
		expect(chunkGraph.getNumberOfEntryModules(oneChunk)).toBe(1);
	});
});
