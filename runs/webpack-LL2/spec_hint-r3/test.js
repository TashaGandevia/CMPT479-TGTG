const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

let tmpRoot;
let counter = 0;

beforeAll(() => {
	tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL2-"));
});

afterAll(() => {
	if (tmpRoot) {
		fs.rmSync(tmpRoot, { recursive: true, force: true });
	}
});

/**
 * Writes files to a fresh directory and runs webpack on them.
 * @param {Record<string,string>} files files
 * @param {(dir: string) => object} makeConfig config factory
 * @returns {Promise<{compilation: any, dir: string}>} result
 */
const run = (files, makeConfig) => {
	const dir = path.join(tmpRoot, `case${counter++}`);
	fs.mkdirSync(dir, { recursive: true });
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	const config = Object.assign(
		{
			mode: "none",
			devtool: false,
			context: dir,
			output: { path: path.join(dir, "dist") }
		},
		makeConfig(dir)
	);
	return new Promise((resolve, reject) => {
		webpack(config, (err, stats) => {
			if (err) return reject(err);
			if (stats.hasErrors()) {
				return reject(new Error(stats.toString({ all: false, errors: true })));
			}
			resolve({ compilation: stats.compilation, dir });
		});
	});
};

const findModule = (compilation, name) => {
	const found = [...compilation.modules].find(
		(m) => m.resource && path.basename(m.resource) === name
	);
	if (!found) throw new Error(`module ${name} not found`);
	return found;
};

describe("buildChunkGraph processQueue (via webpack)", () => {
	it("connects the entry module to the entry chunk", async () => {
		const { compilation } = await run(
			{ "a.js": "module.exports = 1;" },
			() => ({ entry: { main: "./a.js" } })
		);
		const { chunkGraph } = compilation;
		const chunk = compilation.namedChunks.get("main");
		const a = findModule(compilation, "a.js");
		expect(chunkGraph.isModuleInChunk(a, chunk)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(a, chunk)).toBe(true);
		expect([...chunkGraph.getChunkEntryModulesIterable(chunk)]).toEqual([a]);
	});

	it("adds all transitively required modules to the chunk", async () => {
		const { compilation } = await run(
			{
				"a.js": "require('./b');",
				"b.js": "require('./c');",
				"c.js": "module.exports = 3;"
			},
			() => ({ entry: { main: "./a.js" } })
		);
		const { chunkGraph } = compilation;
		const chunk = compilation.namedChunks.get("main");
		for (const n of ["a.js", "b.js", "c.js"]) {
			expect(chunkGraph.isModuleInChunk(findModule(compilation, n), chunk)).toBe(
				true
			);
		}
		expect(chunkGraph.isEntryModuleInChunk(findModule(compilation, "b.js"), chunk)).toBe(false);
		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(3);
	});

	it("assigns pre order and post order indices", async () => {
		const { compilation } = await run(
			{
				"a.js": "require('./b'); require('./c');",
				"b.js": "module.exports = 2;",
				"c.js": "module.exports = 3;"
			},
			() => ({ entry: { main: "./a.js" } })
		);
		const { moduleGraph } = compilation;
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		const c = findModule(compilation, "c.js");

		const pre = [a, b, c].map((m) => moduleGraph.getPreOrderIndex(m));
		const post = [a, b, c].map((m) => moduleGraph.getPostOrderIndex(m));
		expect(pre.every((i) => typeof i === "number")).toBe(true);
		expect(post.every((i) => typeof i === "number")).toBe(true);
		expect(new Set(pre).size).toBe(3);
		expect(new Set(post).size).toBe(3);
		expect([...pre].sort()).toEqual([0, 1, 2]);
		expect([...post].sort()).toEqual([0, 1, 2]);
		// entry is entered first and left last
		expect(pre[0]).toBe(0);
		expect(post[0]).toBe(2);
		// children are left before the parent
		expect(post[1]).toBeLessThan(post[0]);
		expect(post[2]).toBeLessThan(post[0]);
		expect(pre[1]).toBeGreaterThan(pre[0]);
	});

	it("assigns chunk group level module indices on the entrypoint", async () => {
		const { compilation } = await run(
			{
				"a.js": "require('./b');",
				"b.js": "module.exports = 2;"
			},
			() => ({ entry: { main: "./a.js" } })
		);
		const entrypoint = compilation.entrypoints.get("main");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		expect(entrypoint.getModulePreOrderIndex(a)).toBe(0);
		expect(entrypoint.getModulePreOrderIndex(b)).toBe(1);
		expect(entrypoint.getModulePostOrderIndex(b)).toBe(0);
		expect(entrypoint.getModulePostOrderIndex(a)).toBe(1);
	});

	it("does not duplicate a module reachable via several paths (diamond)", async () => {
		const { compilation } = await run(
			{
				"a.js": "require('./b'); require('./c');",
				"b.js": "require('./d');",
				"c.js": "require('./d');",
				"d.js": "module.exports = 4;"
			},
			() => ({ entry: { main: "./a.js" } })
		);
		const { chunkGraph, moduleGraph } = compilation;
		const chunk = compilation.namedChunks.get("main");
		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(4);
		const indices = ["a.js", "b.js", "c.js", "d.js"].map((n) =>
			moduleGraph.getPreOrderIndex(findModule(compilation, n))
		);
		expect(new Set(indices).size).toBe(4);
		const post = ["a.js", "b.js", "c.js", "d.js"].map((n) =>
			moduleGraph.getPostOrderIndex(findModule(compilation, n))
		);
		expect(new Set(post).size).toBe(4);
		// d is left before b and c, which are left before a
		expect(post[3]).toBeLessThan(post[1]);
		expect(post[3]).toBeLessThan(post[2]);
		expect(post[0]).toBe(3);
	});

	it("puts async imported modules in a separate chunk", async () => {
		const { compilation } = await run(
			{
				"a.js": "import('./b');",
				"b.js": "module.exports = 2;"
			},
			() => ({ entry: { main: "./a.js" } })
		);
		const { chunkGraph } = compilation;
		const mainChunk = compilation.namedChunks.get("main");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		expect(chunkGraph.isModuleInChunk(a, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(b, mainChunk)).toBe(false);
		const chunksOfB = chunkGraph.getModuleChunks(b);
		expect(chunksOfB.length).toBe(1);
		expect(chunksOfB[0]).not.toBe(mainChunk);
		expect(chunkGraph.isEntryModuleInChunk(b, chunksOfB[0])).toBe(false);
		// the async chunk group has its own indices
		const [asyncGroup] = chunksOfB[0].groupsIterable;
		expect(asyncGroup.getModulePreOrderIndex(b)).toBe(0);
		expect(asyncGroup.getModulePostOrderIndex(b)).toBe(0);
	});

	it("connects a shared module to the chunks of multiple entries", async () => {
		const { compilation } = await run(
			{
				"e1.js": "require('./shared');",
				"e2.js": "require('./shared');",
				"shared.js": "module.exports = 1;"
			},
			() => ({ entry: { one: "./e1.js", two: "./e2.js" } })
		);
		const { chunkGraph, moduleGraph } = compilation;
		const shared = findModule(compilation, "shared.js");
		const one = compilation.namedChunks.get("one");
		const two = compilation.namedChunks.get("two");
		expect(chunkGraph.isModuleInChunk(shared, one)).toBe(true);
		expect(chunkGraph.isModuleInChunk(shared, two)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(shared, one)).toBe(false);
		expect(chunkGraph.isEntryModuleInChunk(findModule(compilation, "e1.js"), one)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(findModule(compilation, "e2.js"), two)).toBe(true);
		// global indices are set exactly once per module
		const all = [...compilation.modules].map((m) => moduleGraph.getPreOrderIndex(m));
		expect(all.every((i) => typeof i === "number")).toBe(true);
		expect(new Set(all).size).toBe(all.length);
		// per chunk group index of the shared module exists in both
		expect(compilation.entrypoints.get("one").getModulePreOrderIndex(shared)).toBe(1);
		expect(compilation.entrypoints.get("two").getModulePreOrderIndex(shared)).toBe(1);
	});

	it("handles circular dependencies without looping", async () => {
		const { compilation } = await run(
			{
				"a.js": "require('./b');",
				"b.js": "require('./a');"
			},
			() => ({ entry: { main: "./a.js" } })
		);
		const { chunkGraph, moduleGraph } = compilation;
		const chunk = compilation.namedChunks.get("main");
		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(2);
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		expect(moduleGraph.getPreOrderIndex(a)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(1);
		expect(moduleGraph.getPostOrderIndex(b)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(1);
	});
});
