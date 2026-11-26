const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const tmpDirs = [];

const makeProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL2-"));
	tmpDirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const run = (files, entry) =>
	new Promise((resolve, reject) => {
		const dir = makeProject(files);
		const compiler = webpack({
			mode: "none",
			target: "node",
			context: dir,
			entry,
			devtool: false,
			output: { path: path.join(dir, "dist") }
		});
		compiler.run((err, stats) => {
			if (err) {
				return compiler.close(() => reject(err));
			}
			if (stats.hasErrors()) {
				return compiler.close(() =>
					reject(new Error(stats.toString({ all: false, errors: true })))
				);
			}
			const compilation = stats.compilation;
			// collect results before closing
			resolve({
				compilation,
				close: () => new Promise((r) => compiler.close(r))
			});
		});
	});

const findModule = (compilation, name) => {
	for (const m of compilation.modules) {
		if (m.resource && path.basename(m.resource) === name) return m;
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

describe("buildChunkGraph processQueue (via webpack)", () => {
	it("connects modules to chunks and entry modules, and assigns pre/post order indices", async () => {
		const { compilation, close } = await run(
			{
				"index.js": 'import "./a"; import(/* webpackChunkName: "b" */ "./b");',
				"a.js": 'import "./c"; export default 1;',
				"b.js": 'export default "b";',
				"c.js": "export default 3;"
			},
			"./index.js"
		);
		try {
			const { chunkGraph, moduleGraph } = compilation;
			const index = findModule(compilation, "index.js");
			const a = findModule(compilation, "a.js");
			const b = findModule(compilation, "b.js");
			const c = findModule(compilation, "c.js");

			const main = compilation.namedChunks.get("main");
			const bChunk = compilation.namedChunks.get("b");
			expect(main).toBeDefined();
			expect(bChunk).toBeDefined();

			// ADD_AND_ENTER_ENTRY_MODULE
			expect(chunkGraph.isEntryModuleInChunk(index, main)).toBe(true);
			expect(chunkGraph.getNumberOfEntryModules(main)).toBe(1);
			expect(chunkGraph.isEntryModuleInChunk(a, main)).toBe(false);

			// ADD_AND_ENTER_MODULE
			for (const m of [index, a, c]) {
				expect(chunkGraph.isModuleInChunk(m, main)).toBe(true);
			}
			expect(chunkGraph.isModuleInChunk(b, main)).toBe(false);
			expect(chunkGraph.isModuleInChunk(b, bChunk)).toBe(true);

			// pre order (ENTER_MODULE)
			expect(moduleGraph.getPreOrderIndex(index)).toBe(0);
			const pre = [index, a, c, b].map((m) => moduleGraph.getPreOrderIndex(m));
			for (const p of pre) expect(typeof p).toBe("number");
			expect(new Set(pre).size).toBe(4);
			expect(pre[1]).toBeLessThan(pre[2]);
			expect(pre[3]).toBeGreaterThan(pre[0]);

			// post order (LEAVE_MODULE)
			const post = [index, a, c, b].map((m) =>
				moduleGraph.getPostOrderIndex(m)
			);
			for (const p of post) expect(typeof p).toBe("number");
			expect(new Set(post).size).toBe(4);
			// c finishes before a, a before index
			expect(post[2]).toBeLessThan(post[1]);
			expect(post[1]).toBeLessThan(post[0]);

			// chunk group indices
			const entrypoint = compilation.entrypoints.get("main");
			expect(entrypoint.getModulePreOrderIndex(index)).toBe(0);
			expect(entrypoint.getModulePreOrderIndex(a)).toBe(1);
			expect(entrypoint.getModulePreOrderIndex(c)).toBe(2);
			expect(entrypoint.getModulePostOrderIndex(c)).toBe(0);
			expect(entrypoint.getModulePostOrderIndex(a)).toBe(1);
			expect(entrypoint.getModulePostOrderIndex(index)).toBe(2);
			// b is not in the entrypoint's own sync graph
			expect(entrypoint.getModulePreOrderIndex(b)).toBeUndefined();
		} finally {
			await close();
		}
	});

	it("handles a module that is imported twice without duplicating it in the chunk", async () => {
		const { compilation, close } = await run(
			{
				"index.js": 'import "./a"; import "./b"; import "./shared";',
				"a.js": 'import "./shared"; export default 1;',
				"b.js": 'import "./shared"; export default 2;',
				"shared.js": "export default 3;"
			},
			"./index.js"
		);
		try {
			const { chunkGraph, moduleGraph } = compilation;
			const main = compilation.namedChunks.get("main");
			const shared = findModule(compilation, "shared.js");
			expect(chunkGraph.isModuleInChunk(shared, main)).toBe(true);
			expect(chunkGraph.getChunkModules(main).filter((m) => m === shared)).toHaveLength(1);

			const modules = ["index.js", "a.js", "b.js", "shared.js"].map((n) =>
				findModule(compilation, n)
			);
			const pre = modules.map((m) => moduleGraph.getPreOrderIndex(m));
			const post = modules.map((m) => moduleGraph.getPostOrderIndex(m));
			expect(new Set(pre).size).toBe(4);
			expect(new Set(post).size).toBe(4);
			expect([...pre].sort()).toEqual([0, 1, 2, 3]);
			expect([...post].sort()).toEqual([0, 1, 2, 3]);
			// shared is entered first via a, so before b
			expect(pre[3]).toBeLessThan(pre[2]);
		} finally {
			await close();
		}
	});

	it("keeps global indices set once for a module shared by two entrypoints", async () => {
		const { compilation, close } = await run(
			{
				"one.js": 'import "./shared"; export default 1;',
				"two.js": 'import "./shared"; export default 2;',
				"shared.js": "export default 3;"
			},
			{ one: "./one.js", two: "./two.js" }
		);
		try {
			const { chunkGraph, moduleGraph } = compilation;
			const shared = findModule(compilation, "shared.js");
			const one = findModule(compilation, "one.js");
			const two = findModule(compilation, "two.js");
			const chunkOne = compilation.namedChunks.get("one");
			const chunkTwo = compilation.namedChunks.get("two");

			expect(chunkGraph.isModuleInChunk(shared, chunkOne)).toBe(true);
			expect(chunkGraph.isModuleInChunk(shared, chunkTwo)).toBe(true);
			expect(chunkGraph.isEntryModuleInChunk(one, chunkOne)).toBe(true);
			expect(chunkGraph.isEntryModuleInChunk(two, chunkTwo)).toBe(true);

			const pre = [one, two, shared].map((m) => moduleGraph.getPreOrderIndex(m));
			const post = [one, two, shared].map((m) => moduleGraph.getPostOrderIndex(m));
			expect(new Set(pre).size).toBe(3);
			expect(new Set(post).size).toBe(3);

			// per chunk group indices exist for shared in both entrypoints
			for (const name of ["one", "two"]) {
				const ep = compilation.entrypoints.get(name);
				expect(ep.getModulePreOrderIndex(shared)).toBe(1);
				expect(ep.getModulePostOrderIndex(shared)).toBe(0);
			}
		} finally {
			await close();
		}
	});
});
