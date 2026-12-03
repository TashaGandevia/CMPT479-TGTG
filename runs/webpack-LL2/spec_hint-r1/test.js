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

const compile = (dir, entry) =>
	new Promise((resolve, reject) => {
		webpack(
			{
				mode: "development",
				devtool: false,
				context: dir,
				entry,
				target: "node",
				output: { path: path.join(dir, "dist") }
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

const getModule = (compilation, dir, name) => {
	const resource = path.join(dir, name);
	for (const m of compilation.modules) {
		if (m.resource === resource) return m;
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

describe("buildChunkGraph processQueue (through webpack)", () => {
	it("connects the entry module and its dependencies to the entry chunk", async () => {
		const dir = createProject({
			"entry.js": "require('./a'); require('./b');",
			"a.js": "module.exports = 'a';",
			"b.js": "module.exports = 'b';"
		});
		const compilation = await compile(dir, { main: "./entry.js" });
		const { chunkGraph } = compilation;
		const entry = getModule(compilation, dir, "entry.js");
		const a = getModule(compilation, dir, "a.js");
		const b = getModule(compilation, dir, "b.js");
		const chunk = compilation.namedChunks.get("main");

		expect(chunk).toBeDefined();
		expect(chunkGraph.isModuleInChunk(entry, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(a, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(b, chunk)).toBe(true);
		expect(chunkGraph.getNumberOfEntryModules(chunk)).toBe(1);
		expect(chunkGraph.isEntryModuleInChunk(entry, chunk)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(a, chunk)).toBe(false);
	});

	it("assigns pre-order and post-order indices in the module graph", async () => {
		const dir = createProject({
			"entry.js": "require('./a'); require('./b');",
			"a.js": "require('./c'); module.exports = 'a';",
			"b.js": "module.exports = 'b';",
			"c.js": "module.exports = 'c';"
		});
		const compilation = await compile(dir, { main: "./entry.js" });
		const { moduleGraph } = compilation;
		const entry = getModule(compilation, dir, "entry.js");
		const a = getModule(compilation, dir, "a.js");
		const b = getModule(compilation, dir, "b.js");
		const c = getModule(compilation, dir, "c.js");

		const pre = [entry, a, b, c].map((m) => moduleGraph.getPreOrderIndex(m));
		const post = [entry, a, b, c].map((m) => moduleGraph.getPostOrderIndex(m));
		for (const i of [...pre, ...post]) {
			expect(typeof i).toBe("number");
		}
		expect(new Set(pre).size).toBe(4);
		expect(new Set(post).size).toBe(4);

		const preOf = (m) => moduleGraph.getPreOrderIndex(m);
		const postOf = (m) => moduleGraph.getPostOrderIndex(m);
		// pre-order: parent before children, depth first
		expect(preOf(entry)).toBeLessThan(preOf(a));
		expect(preOf(a)).toBeLessThan(preOf(c));
		expect(preOf(c)).toBeLessThan(preOf(b));
		// post-order: children before parent
		expect(postOf(c)).toBeLessThan(postOf(a));
		expect(postOf(a)).toBeLessThan(postOf(b));
		expect(postOf(b)).toBeLessThan(postOf(entry));
	});

	it("assigns pre/post order indices within the chunk group", async () => {
		const dir = createProject({
			"entry.js": "require('./a');",
			"a.js": "require('./b'); module.exports = 'a';",
			"b.js": "module.exports = 'b';"
		});
		const compilation = await compile(dir, { main: "./entry.js" });
		const entrypoint = compilation.entrypoints.get("main");
		const entry = getModule(compilation, dir, "entry.js");
		const a = getModule(compilation, dir, "a.js");
		const b = getModule(compilation, dir, "b.js");

		expect(entrypoint.getModulePreOrderIndex(entry)).toBe(0);
		expect(entrypoint.getModulePreOrderIndex(a)).toBe(1);
		expect(entrypoint.getModulePreOrderIndex(b)).toBe(2);
		expect(entrypoint.getModulePostOrderIndex(b)).toBe(0);
		expect(entrypoint.getModulePostOrderIndex(a)).toBe(1);
		expect(entrypoint.getModulePostOrderIndex(entry)).toBe(2);
	});

	it("keeps the first indices when a module is reachable by several paths", async () => {
		const dir = createProject({
			"entry.js": "require('./a'); require('./b');",
			"a.js": "require('./c');",
			"b.js": "require('./c');",
			"c.js": "module.exports = 'c';"
		});
		const compilation = await compile(dir, { main: "./entry.js" });
		const { chunkGraph, moduleGraph } = compilation;
		const chunk = compilation.namedChunks.get("main");
		const entry = getModule(compilation, dir, "entry.js");
		const a = getModule(compilation, dir, "a.js");
		const b = getModule(compilation, dir, "b.js");
		const c = getModule(compilation, dir, "c.js");

		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(4);
		expect(moduleGraph.getPreOrderIndex(c)).toBeLessThan(
			moduleGraph.getPreOrderIndex(b)
		);
		expect(moduleGraph.getPreOrderIndex(c)).toBeGreaterThan(
			moduleGraph.getPreOrderIndex(a)
		);
		expect(moduleGraph.getPostOrderIndex(c)).toBeLessThan(
			moduleGraph.getPostOrderIndex(a)
		);
		expect(moduleGraph.getPostOrderIndex(entry)).toBe(3);
	});

	it("handles multiple entries sharing a module", async () => {
		const dir = createProject({
			"one.js": "require('./shared');",
			"two.js": "require('./shared');",
			"shared.js": "module.exports = 1;"
		});
		const compilation = await compile(dir, {
			one: "./one.js",
			two: "./two.js"
		});
		const { chunkGraph } = compilation;
		const shared = getModule(compilation, dir, "shared.js");
		const one = getModule(compilation, dir, "one.js");
		const two = getModule(compilation, dir, "two.js");
		const chunkOne = compilation.namedChunks.get("one");
		const chunkTwo = compilation.namedChunks.get("two");

		expect(chunkGraph.isModuleInChunk(shared, chunkOne)).toBe(true);
		expect(chunkGraph.isModuleInChunk(shared, chunkTwo)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(one, chunkOne)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(two, chunkTwo)).toBe(true);
		expect(chunkGraph.isModuleInChunk(one, chunkTwo)).toBe(false);
		expect(
			compilation.entrypoints.get("one").getModulePreOrderIndex(shared)
		).toBe(1);
		expect(
			compilation.entrypoints.get("two").getModulePreOrderIndex(shared)
		).toBe(1);
		expect(
			compilation.entrypoints.get("two").getModulePostOrderIndex(shared)
		).toBe(0);
	});

	it("places async modules into a separate chunk", async () => {
		const dir = createProject({
			"entry.js": "import('./lazy');",
			"lazy.js": "module.exports = 'lazy';"
		});
		const compilation = await compile(dir, { main: "./entry.js" });
		const { chunkGraph } = compilation;
		const entry = getModule(compilation, dir, "entry.js");
		const lazy = getModule(compilation, dir, "lazy.js");
		const mainChunk = compilation.namedChunks.get("main");

		expect(chunkGraph.isModuleInChunk(entry, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(lazy, mainChunk)).toBe(false);
		const lazyChunks = chunkGraph.getModuleChunks(lazy);
		expect(lazyChunks.length).toBe(1);
		expect(lazyChunks[0]).not.toBe(mainChunk);
		expect(chunkGraph.getNumberOfEntryModules(lazyChunks[0])).toBe(0);
		// lazy module still gets graph indices
		expect(typeof compilation.moduleGraph.getPreOrderIndex(lazy)).toBe("number");
		expect(typeof compilation.moduleGraph.getPostOrderIndex(lazy)).toBe(
			"number"
		);
	});

	it("does not duplicate modules already available from the parent chunk", async () => {
		const dir = createProject({
			"entry.js": "require('./a'); import('./b');",
			"a.js": "module.exports = 'a';",
			"b.js": "require('./a'); module.exports = 'b';"
		});
		const compilation = await compile(dir, { main: "./entry.js" });
		const { chunkGraph } = compilation;
		const a = getModule(compilation, dir, "a.js");
		const b = getModule(compilation, dir, "b.js");

		const aChunks = chunkGraph.getModuleChunks(a);
		expect(aChunks.length).toBe(1);
		expect(aChunks[0]).toBe(compilation.namedChunks.get("main"));
		const bChunks = chunkGraph.getModuleChunks(b);
		expect(bChunks.length).toBe(1);
		expect(bChunks[0]).not.toBe(aChunks[0]);
	});

	it("processes entry modules with dependOn / runtime chunks", async () => {
		const dir = createProject({
			"one.js": "require('./shared');",
			"two.js": "require('./shared');",
			"shared.js": "module.exports = 1;"
		});
		const compilation = await compile(dir, {
			one: { import: "./one.js", runtime: "rt" },
			two: { import: "./two.js", runtime: "rt" }
		});
		const { chunkGraph } = compilation;
		const one = getModule(compilation, dir, "one.js");
		const two = getModule(compilation, dir, "two.js");

		expect(chunkGraph.isEntryModuleInChunk(one, compilation.namedChunks.get("one"))).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(two, compilation.namedChunks.get("two"))).toBe(true);
		expect(compilation.namedChunks.get("rt")).toBeDefined();
	});
});
