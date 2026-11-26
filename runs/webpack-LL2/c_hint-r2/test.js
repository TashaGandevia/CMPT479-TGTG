const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

jest.setTimeout(60000);

const createProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL2-"));
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const cleanup = (dir) => {
	fs.rmSync(dir, { recursive: true, force: true });
};

const build = (files, entry) =>
	new Promise((resolve, reject) => {
		const dir = createProject(files);
		let compiler;
		try {
			compiler = webpack({
				mode: "none",
				context: dir,
				entry,
				devtool: false,
				output: { path: path.join(dir, "dist") },
				optimization: {
					concatenateModules: false,
					splitChunks: false,
					runtimeChunk: false
				}
			});
		} catch (err) {
			cleanup(dir);
			reject(err);
			return;
		}
		compiler.run((err, stats) => {
			if (err) {
				compiler.close(() => {
					cleanup(dir);
					reject(err);
				});
				return;
			}
			const compilation = stats.compilation;
			if (stats.hasErrors()) {
				const msg = stats.toString({ all: false, errors: true });
				compiler.close(() => {
					cleanup(dir);
					reject(new Error(msg));
				});
				return;
			}
			// Keep results (indices are stored on graph objects) then clean up
			compiler.close((err2) => {
				cleanup(dir);
				if (err2) return reject(err2);
				resolve(compilation);
			});
		});
	});

const findModule = (compilation, name) => {
	for (const m of compilation.modules) {
		if (m.resource && path.basename(m.resource) === name) return m;
	}
	throw new Error(`Module ${name} not found`);
};

describe("buildChunkGraph processQueue (via webpack)", () => {
	it("connects the entry module to the entry chunk and assigns pre/post order indices in a chain", async () => {
		const compilation = await build(
			{
				"index.js": "import './a.js';\nconsole.log('index');",
				"a.js": "import './b.js';\nconsole.log('a');",
				"b.js": "console.log('b');"
			},
			"./index.js"
		);
		const { chunkGraph, moduleGraph } = compilation;
		const index = findModule(compilation, "index.js");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");

		const entrypoint = compilation.entrypoints.get("main");
		const chunk = entrypoint.chunks[0];

		expect(chunkGraph.isModuleInChunk(index, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(a, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(b, chunk)).toBe(true);
		expect(chunkGraph.getNumberOfEntryModules(chunk)).toBe(1);
		expect([...chunkGraph.getChunkEntryModulesIterable(chunk)]).toEqual([
			index
		]);

		// pre-order: parent before child
		expect(moduleGraph.getPreOrderIndex(index)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(2);
		// post-order: child before parent
		expect(moduleGraph.getPostOrderIndex(b)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPostOrderIndex(index)).toBe(2);

		// chunk group indices
		expect(entrypoint.getModulePreOrderIndex(index)).toBe(0);
		expect(entrypoint.getModulePreOrderIndex(a)).toBe(1);
		expect(entrypoint.getModulePreOrderIndex(b)).toBe(2);
		expect(entrypoint.getModulePostOrderIndex(b)).toBe(0);
		expect(entrypoint.getModulePostOrderIndex(a)).toBe(1);
		expect(entrypoint.getModulePostOrderIndex(index)).toBe(2);
	});

	it("does not process a module twice when it is reachable through multiple paths (diamond)", async () => {
		const compilation = await build(
			{
				"index.js": "import './a.js';\nimport './b.js';\nconsole.log('index');",
				"a.js": "import './c.js';\nconsole.log('a');",
				"b.js": "import './c.js';\nconsole.log('b');",
				"c.js": "console.log('c');"
			},
			"./index.js"
		);
		const { chunkGraph, moduleGraph } = compilation;
		const names = ["index.js", "a.js", "b.js", "c.js"];
		const mods = names.map((n) => findModule(compilation, n));
		const [index, a, b, c] = mods;
		const chunk = compilation.entrypoints.get("main").chunks[0];

		for (const m of mods) {
			expect(chunkGraph.isModuleInChunk(m, chunk)).toBe(true);
		}
		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(4);

		const pre = mods.map((m) => moduleGraph.getPreOrderIndex(m));
		const post = mods.map((m) => moduleGraph.getPostOrderIndex(m));
		// indices are unique and contiguous
		expect([...pre].sort((x, y) => x - y)).toEqual([0, 1, 2, 3]);
		expect([...post].sort((x, y) => x - y)).toEqual([0, 1, 2, 3]);

		expect(moduleGraph.getPreOrderIndex(index)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(a)).toBeLessThan(
			moduleGraph.getPreOrderIndex(c)
		);
		expect(moduleGraph.getPreOrderIndex(a)).toBeLessThan(
			moduleGraph.getPreOrderIndex(b)
		);
		expect(moduleGraph.getPostOrderIndex(c)).toBeLessThan(
			moduleGraph.getPostOrderIndex(a)
		);
		expect(moduleGraph.getPostOrderIndex(a)).toBeLessThan(
			moduleGraph.getPostOrderIndex(b)
		);
		expect(moduleGraph.getPostOrderIndex(index)).toBe(3);
	});

	it("puts async modules in a separate chunk and processes them after the sync graph", async () => {
		const compilation = await build(
			{
				"index.js": "import('./async.js');\nconsole.log('index');",
				"async.js": "import './dep.js';\nconsole.log('async');",
				"dep.js": "console.log('dep');"
			},
			"./index.js"
		);
		const { chunkGraph, moduleGraph } = compilation;
		const index = findModule(compilation, "index.js");
		const asyncMod = findModule(compilation, "async.js");
		const dep = findModule(compilation, "dep.js");

		const entrypoint = compilation.entrypoints.get("main");
		const entryChunk = entrypoint.chunks[0];
		expect(compilation.chunks.size).toBe(2);

		expect(chunkGraph.isModuleInChunk(index, entryChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(asyncMod, entryChunk)).toBe(false);
		expect(chunkGraph.isModuleInChunk(dep, entryChunk)).toBe(false);

		const asyncChunk = [...compilation.chunks].find((c) => c !== entryChunk);
		expect(chunkGraph.isModuleInChunk(asyncMod, asyncChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(dep, asyncChunk)).toBe(true);
		expect(chunkGraph.getNumberOfEntryModules(asyncChunk)).toBe(0);

		// Async chunk group has its own indices starting at 0
		const asyncGroup = [...asyncChunk.groupsIterable][0];
		expect(asyncGroup.getModulePreOrderIndex(asyncMod)).toBe(0);
		expect(asyncGroup.getModulePreOrderIndex(dep)).toBe(1);
		expect(asyncGroup.getModulePostOrderIndex(dep)).toBe(0);
		expect(asyncGroup.getModulePostOrderIndex(asyncMod)).toBe(1);
		// entry group does not know async modules
		expect(entrypoint.getModulePreOrderIndex(asyncMod)).toBeUndefined();

		// global indices: entry finishes before async chunk is processed
		expect(moduleGraph.getPreOrderIndex(index)).toBeLessThan(
			moduleGraph.getPreOrderIndex(asyncMod)
		);
		expect(moduleGraph.getPostOrderIndex(index)).toBeLessThan(
			moduleGraph.getPostOrderIndex(asyncMod)
		);
	});

	it("sets global indices only once but per-chunk-group indices for each entry sharing a module", async () => {
		const compilation = await build(
			{
				"a.js": "import './shared.js';\nconsole.log('a');",
				"b.js": "import './shared.js';\nconsole.log('b');",
				"shared.js": "console.log('shared');"
			},
			{ a: "./a.js", b: "./b.js" }
		);
		const { chunkGraph, moduleGraph } = compilation;
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		const shared = findModule(compilation, "shared.js");

		const epA = compilation.entrypoints.get("a");
		const epB = compilation.entrypoints.get("b");
		const chunkA = epA.chunks[0];
		const chunkB = epB.chunks[0];
		expect(chunkA).not.toBe(chunkB);

		expect(chunkGraph.isModuleInChunk(shared, chunkA)).toBe(true);
		expect(chunkGraph.isModuleInChunk(shared, chunkB)).toBe(true);
		expect(chunkGraph.isModuleEntryModule(a)).toBe(true);
		expect(chunkGraph.isModuleEntryModule(b)).toBe(true);
		expect(chunkGraph.isModuleEntryModule(shared)).toBe(false);

		// per chunk group indices are independent
		expect(epA.getModulePreOrderIndex(a)).toBe(0);
		expect(epA.getModulePreOrderIndex(shared)).toBe(1);
		expect(epA.getModulePostOrderIndex(shared)).toBe(0);
		expect(epA.getModulePostOrderIndex(a)).toBe(1);
		expect(epB.getModulePreOrderIndex(b)).toBe(0);
		expect(epB.getModulePreOrderIndex(shared)).toBe(1);
		expect(epB.getModulePostOrderIndex(shared)).toBe(0);
		expect(epB.getModulePostOrderIndex(b)).toBe(1);

		// global indices unique and contiguous (set once per module)
		const mods = [a, b, shared];
		const pre = mods.map((m) => moduleGraph.getPreOrderIndex(m));
		const post = mods.map((m) => moduleGraph.getPostOrderIndex(m));
		expect([...pre].sort((x, y) => x - y)).toEqual([0, 1, 2]);
		expect([...post].sort((x, y) => x - y)).toEqual([0, 1, 2]);
	});

	it("handles a circular dependency without looping and assigns every module indices", async () => {
		const compilation = await build(
			{
				"index.js": "import './a.js';\nconsole.log('index');",
				"a.js": "import './b.js';\nexport const a = 1;",
				"b.js": "import './a.js';\nexport const b = 2;"
			},
			"./index.js"
		);
		const { chunkGraph, moduleGraph } = compilation;
		const mods = ["index.js", "a.js", "b.js"].map((n) =>
			findModule(compilation, n)
		);
		const chunk = compilation.entrypoints.get("main").chunks[0];
		for (const m of mods) {
			expect(chunkGraph.isModuleInChunk(m, chunk)).toBe(true);
			expect(moduleGraph.getPreOrderIndex(m)).toBeDefined();
			expect(moduleGraph.getPostOrderIndex(m)).toBeDefined();
		}
		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(3);
		const pre = mods.map((m) => moduleGraph.getPreOrderIndex(m));
		const post = mods.map((m) => moduleGraph.getPostOrderIndex(m));
		expect([...pre].sort((x, y) => x - y)).toEqual([0, 1, 2]);
		expect([...post].sort((x, y) => x - y)).toEqual([0, 1, 2]);
	});
});
