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

const build = (files, entry = { main: "./index.js" }) =>
	new Promise((resolve, reject) => {
		const dir = createProject(files);
		const compiler = webpack({
			context: dir,
			mode: "development",
			devtool: false,
			cache: false,
			entry,
			output: { path: path.join(dir, "dist") },
			optimization: { minimize: false }
		});
		// do not write anything to disk
		compiler.hooks.shouldEmit.tap("test", () => false);
		compiler.run((err, stats) => {
			if (err) return reject(err);
			const compilation = stats.compilation;
			if (stats.hasErrors()) {
				return reject(new Error(stats.toString({ all: false, errors: true })));
			}
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(compilation);
			});
		});
	});

const findModule = (compilation, name) => {
	for (const m of compilation.modules) {
		if (m.resource && path.basename(m.resource) === name) return m;
	}
	throw new Error(`module ${name} not found`);
};

const entryChunkOf = (compilation, name) =>
	compilation.namedChunks.get(name);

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
	jest.setTimeout(60000);

	it("connects entry module and all dependencies to the entry chunk", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; console.log("index");',
			"a.js": 'import "./b"; console.log("a");',
			"b.js": 'console.log("b");'
		});
		const { chunkGraph } = compilation;
		const chunk = entryChunkOf(compilation, "main");
		const index = findModule(compilation, "index.js");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");

		expect(chunkGraph.isModuleInChunk(index, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(a, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(b, chunk)).toBe(true);
		expect(chunkGraph.getNumberOfEntryModules(chunk)).toBe(1);
		expect(chunkGraph.isEntryModuleInChunk(index, chunk)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(a, chunk)).toBe(false);
	});

	it("assigns pre-order and post-order indices in depth-first order", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; console.log("index");',
			"a.js": 'import "./b"; console.log("a");',
			"b.js": 'console.log("b");'
		});
		const { moduleGraph } = compilation;
		const index = findModule(compilation, "index.js");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");

		expect(moduleGraph.getPreOrderIndex(index)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(2);

		expect(moduleGraph.getPostOrderIndex(b)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPostOrderIndex(index)).toBe(2);
	});

	it("records the same indices on the chunk group", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; console.log("index");',
			"a.js": 'import "./b"; console.log("a");',
			"b.js": 'console.log("b");'
		});
		const chunk = entryChunkOf(compilation, "main");
		const group = chunk.groupsIterable.values().next().value;
		const index = findModule(compilation, "index.js");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");

		expect(group.getModulePreOrderIndex(index)).toBe(0);
		expect(group.getModulePreOrderIndex(a)).toBe(1);
		expect(group.getModulePreOrderIndex(b)).toBe(2);
		expect(group.getModulePostOrderIndex(b)).toBe(0);
		expect(group.getModulePostOrderIndex(a)).toBe(1);
		expect(group.getModulePostOrderIndex(index)).toBe(2);
	});

	it("orders sibling imports by source order", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; import "./b"; console.log("index");',
			"a.js": 'console.log("a");',
			"b.js": 'console.log("b");'
		});
		const { moduleGraph } = compilation;
		const index = findModule(compilation, "index.js");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");

		expect(moduleGraph.getPreOrderIndex(index)).toBeLessThan(
			moduleGraph.getPreOrderIndex(a)
		);
		expect(moduleGraph.getPreOrderIndex(a)).toBeLessThan(
			moduleGraph.getPreOrderIndex(b)
		);
		expect(moduleGraph.getPostOrderIndex(a)).toBeLessThan(
			moduleGraph.getPostOrderIndex(b)
		);
		expect(moduleGraph.getPostOrderIndex(b)).toBeLessThan(
			moduleGraph.getPostOrderIndex(index)
		);
	});

	it("adds a shared module to a chunk only once and indexes it once", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; import "./b"; console.log("index");',
			"a.js": 'import "./shared"; console.log("a");',
			"b.js": 'import "./shared"; console.log("b");',
			"shared.js": 'console.log("shared");'
		});
		const { chunkGraph, moduleGraph } = compilation;
		const chunk = entryChunkOf(compilation, "main");
		const shared = findModule(compilation, "shared.js");

		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(4);
		expect(chunkGraph.isModuleInChunk(shared, chunk)).toBe(true);

		const pre = [];
		const post = [];
		for (const m of compilation.modules) {
			pre.push(moduleGraph.getPreOrderIndex(m));
			post.push(moduleGraph.getPostOrderIndex(m));
		}
		expect(new Set(pre).size).toBe(pre.length);
		expect(new Set(post).size).toBe(post.length);
		expect([...pre].sort((x, y) => x - y)).toEqual([0, 1, 2, 3]);
		expect([...post].sort((x, y) => x - y)).toEqual([0, 1, 2, 3]);
	});

	it("processes async blocks into separate chunks with their own indices", async () => {
		const compilation = await build({
			"index.js": 'import("./c"); console.log("index");',
			"c.js": 'import "./d"; console.log("c");',
			"d.js": 'console.log("d");'
		});
		const { chunkGraph } = compilation;
		const mainChunk = entryChunkOf(compilation, "main");
		const c = findModule(compilation, "c.js");
		const d = findModule(compilation, "d.js");
		const index = findModule(compilation, "index.js");

		expect(chunkGraph.isModuleInChunk(c, mainChunk)).toBe(false);
		expect(chunkGraph.isModuleInChunk(d, mainChunk)).toBe(false);
		expect(chunkGraph.isModuleInChunk(index, mainChunk)).toBe(true);

		const asyncChunks = [...compilation.chunks].filter((ch) => ch !== mainChunk);
		expect(asyncChunks.length).toBe(1);
		const asyncChunk = asyncChunks[0];
		expect(chunkGraph.isModuleInChunk(c, asyncChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(d, asyncChunk)).toBe(true);
		expect(chunkGraph.getNumberOfEntryModules(asyncChunk)).toBe(0);

		const asyncGroup = asyncChunk.groupsIterable.values().next().value;
		expect(asyncGroup.getModulePreOrderIndex(c)).toBe(0);
		expect(asyncGroup.getModulePreOrderIndex(d)).toBe(1);
		expect(asyncGroup.getModulePostOrderIndex(d)).toBe(0);
		expect(asyncGroup.getModulePostOrderIndex(c)).toBe(1);
	});

	it("skips modules already available from the parent chunk", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; import("./c"); console.log("index");',
			"a.js": 'console.log("a");',
			"c.js": 'import "./a"; console.log("c");'
		});
		const { chunkGraph } = compilation;
		const mainChunk = entryChunkOf(compilation, "main");
		const a = findModule(compilation, "a.js");
		const c = findModule(compilation, "c.js");
		const asyncChunk = [...compilation.chunks].find((ch) => ch !== mainChunk);

		expect(chunkGraph.isModuleInChunk(a, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(c, asyncChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(a, asyncChunk)).toBe(false);
	});

	it("handles multiple entries sharing a module", async () => {
		const compilation = await build(
			{
				"e1.js": 'import "./shared"; console.log("e1");',
				"e2.js": 'import "./shared"; console.log("e2");',
				"shared.js": 'console.log("shared");'
			},
			{ one: "./e1.js", two: "./e2.js" }
		);
		const { chunkGraph, moduleGraph } = compilation;
		const one = entryChunkOf(compilation, "one");
		const two = entryChunkOf(compilation, "two");
		const e1 = findModule(compilation, "e1.js");
		const e2 = findModule(compilation, "e2.js");
		const shared = findModule(compilation, "shared.js");

		expect(chunkGraph.isEntryModuleInChunk(e1, one)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(e2, two)).toBe(true);
		expect(chunkGraph.isModuleInChunk(shared, one)).toBe(true);
		expect(chunkGraph.isModuleInChunk(shared, two)).toBe(true);

		const groupOne = one.groupsIterable.values().next().value;
		const groupTwo = two.groupsIterable.values().next().value;
		expect(groupOne.getModulePreOrderIndex(e1)).toBe(0);
		expect(groupOne.getModulePreOrderIndex(shared)).toBe(1);
		expect(groupTwo.getModulePreOrderIndex(e2)).toBe(0);
		expect(groupTwo.getModulePreOrderIndex(shared)).toBe(1);
		expect(groupOne.getModulePostOrderIndex(shared)).toBe(0);
		expect(groupTwo.getModulePostOrderIndex(shared)).toBe(0);

		// global indices are assigned once per module and are unique
		const pre = [e1, e2, shared].map((m) => moduleGraph.getPreOrderIndex(m));
		const post = [e1, e2, shared].map((m) => moduleGraph.getPostOrderIndex(m));
		expect(pre.every((i) => typeof i === "number")).toBe(true);
		expect(post.every((i) => typeof i === "number")).toBe(true);
		expect(new Set(pre).size).toBe(3);
		expect(new Set(post).size).toBe(3);
	});

	it("handles circular dependencies without looping forever", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; console.log("index");',
			"a.js": 'import "./b"; console.log("a");',
			"b.js": 'import "./a"; console.log("b");'
		});
		const { chunkGraph, moduleGraph } = compilation;
		const chunk = entryChunkOf(compilation, "main");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");

		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(3);
		expect(moduleGraph.getPreOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(2);
		expect(moduleGraph.getPostOrderIndex(b)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(1);
	});
});
