"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

/** @type {string[]} */
const tempDirs = [];

const createFixture = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL2-"));
	tempDirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const compile = (files, extraOptions = {}) => {
	const dir = createFixture(files);
	return new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			context: dir,
			entry: "./entry.js",
			target: "node",
			devtool: false,
			output: { path: path.join(dir, "dist") },
			optimization: {
				concatenateModules: false,
				sideEffects: false,
				usedExports: false,
				providedExports: false
			},
			...extraOptions
		});
		compiler.hooks.shouldEmit.tap("test", () => false);
		compiler.run((err, stats) => {
			if (err) return reject(err);
			const compilation = stats.compilation;
			if (compilation.errors.length > 0) {
				return compiler.close(() => reject(compilation.errors[0]));
			}
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve({ compilation, dir });
			});
		});
	});
};

const findModule = (compilation, dir, name) => {
	const resource = path.join(dir, name);
	for (const m of compilation.modules) {
		if (m.resource === resource) return m;
	}
	throw new Error(`Module ${name} not found`);
};

afterAll(() => {
	for (const dir of tempDirs) {
		try {
			fs.rmSync(dir, { recursive: true, force: true });
		} catch (_err) {
			// ignore
		}
	}
});

describe("buildChunkGraph processQueue (via webpack)", () => {
	jest.setTimeout(60000);

	it("connects modules to the entry chunk and marks the entry module", async () => {
		const { compilation, dir } = await compile({
			"entry.js": "require('./a');",
			"a.js": "require('./b');",
			"b.js": "module.exports = 1;"
		});
		const { chunkGraph } = compilation;
		const entry = findModule(compilation, dir, "entry.js");
		const a = findModule(compilation, dir, "a.js");
		const b = findModule(compilation, dir, "b.js");
		const chunk = compilation.entrypoints.get("main").getEntrypointChunk();

		expect(chunkGraph.isModuleInChunk(entry, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(a, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(b, chunk)).toBe(true);
		expect(chunkGraph.getNumberOfEntryModules(chunk)).toBe(1);
		expect(chunkGraph.isEntryModuleInChunk(entry, chunk)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(a, chunk)).toBe(false);
		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(3);
	});

	it("assigns pre order and post order indexes in module graph", async () => {
		const { compilation, dir } = await compile({
			"entry.js": "require('./a');",
			"a.js": "require('./b');",
			"b.js": "module.exports = 1;"
		});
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

	it("assigns pre and post order indexes in the chunk group", async () => {
		const { compilation, dir } = await compile({
			"entry.js": "require('./a');",
			"a.js": "require('./b');",
			"b.js": "module.exports = 1;"
		});
		const entry = findModule(compilation, dir, "entry.js");
		const a = findModule(compilation, dir, "a.js");
		const b = findModule(compilation, dir, "b.js");
		const group = compilation.entrypoints.get("main");

		expect(group.getModulePreOrderIndex(entry)).toBe(0);
		expect(group.getModulePreOrderIndex(a)).toBe(1);
		expect(group.getModulePreOrderIndex(b)).toBe(2);
		expect(group.getModulePostOrderIndex(b)).toBe(0);
		expect(group.getModulePostOrderIndex(a)).toBe(1);
		expect(group.getModulePostOrderIndex(entry)).toBe(2);
	});

	it("keeps sibling dependency order in pre order indexes", async () => {
		const { compilation, dir } = await compile({
			"entry.js": "require('./a'); require('./b');",
			"a.js": "module.exports = 1;",
			"b.js": "module.exports = 2;"
		});
		const { moduleGraph } = compilation;
		const entry = findModule(compilation, dir, "entry.js");
		const a = findModule(compilation, dir, "a.js");
		const b = findModule(compilation, dir, "b.js");

		expect(moduleGraph.getPreOrderIndex(entry)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(a)).toBeLessThan(
			moduleGraph.getPreOrderIndex(b)
		);
		expect(moduleGraph.getPostOrderIndex(a)).toBeLessThan(
			moduleGraph.getPostOrderIndex(b)
		);
		expect(moduleGraph.getPostOrderIndex(b)).toBeLessThan(
			moduleGraph.getPostOrderIndex(entry)
		);
	});

	it("adds a module required twice only once to a chunk", async () => {
		const { compilation, dir } = await compile({
			"entry.js": "require('./a'); require('./a'); require('./b');",
			"a.js": "module.exports = 1;",
			"b.js": "require('./a');"
		});
		const { chunkGraph } = compilation;
		const a = findModule(compilation, dir, "a.js");
		const chunk = compilation.entrypoints.get("main").getEntrypointChunk();

		expect(chunkGraph.getModuleChunks(a)).toEqual([chunk]);
		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(3);
		// each module gets a unique pre order index
		const indexes = [...compilation.modules].map((m) =>
			compilation.moduleGraph.getPreOrderIndex(m)
		);
		expect(new Set(indexes).size).toBe(indexes.length);
	});

	it("puts async modules into a separate chunk and processes them", async () => {
		const { compilation, dir } = await compile({
			"entry.js": "import('./c');",
			"c.js": "module.exports = 1;"
		});
		const { chunkGraph, moduleGraph } = compilation;
		const entry = findModule(compilation, dir, "entry.js");
		const c = findModule(compilation, dir, "c.js");
		const mainChunk = compilation.entrypoints.get("main").getEntrypointChunk();

		expect(chunkGraph.isModuleInChunk(c, mainChunk)).toBe(false);
		const chunks = chunkGraph.getModuleChunks(c);
		expect(chunks).toHaveLength(1);
		expect(chunks[0]).not.toBe(mainChunk);
		expect(chunkGraph.isEntryModuleInChunk(c, chunks[0])).toBe(false);

		const asyncGroup = chunks[0].groupsIterable.values().next().value;
		expect(asyncGroup.getModulePreOrderIndex(c)).toBe(0);
		expect(asyncGroup.getModulePostOrderIndex(c)).toBe(0);

		expect(moduleGraph.getPreOrderIndex(entry)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(c)).toBeGreaterThan(0);
		expect(moduleGraph.getPostOrderIndex(c)).not.toBeNull();
		expect(moduleGraph.getPostOrderIndex(c)).not.toBe(
			moduleGraph.getPostOrderIndex(entry)
		);
	});

	it("handles multiple entries sharing a module", async () => {
		const { compilation, dir } = await compile(
			{
				"entry.js": "require('./shared');",
				"entry2.js": "require('./shared');",
				"shared.js": "module.exports = 1;"
			},
			{ entry: { one: "./entry.js", two: "./entry2.js" } }
		);
		const { chunkGraph, moduleGraph } = compilation;
		const shared = findModule(compilation, dir, "shared.js");
		const e1 = findModule(compilation, dir, "entry.js");
		const e2 = findModule(compilation, dir, "entry2.js");
		const c1 = compilation.entrypoints.get("one").getEntrypointChunk();
		const c2 = compilation.entrypoints.get("two").getEntrypointChunk();

		expect(chunkGraph.isModuleInChunk(shared, c1)).toBe(true);
		expect(chunkGraph.isModuleInChunk(shared, c2)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(e1, c1)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(e2, c2)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(e1, c2)).toBe(false);

		// module graph indexes are set only once per module
		expect(moduleGraph.getPreOrderIndex(shared)).not.toBeNull();
		const pre = [e1, e2, shared].map((m) => moduleGraph.getPreOrderIndex(m));
		expect(new Set(pre).size).toBe(3);
		const post = [e1, e2, shared].map((m) => moduleGraph.getPostOrderIndex(m));
		expect(new Set(post).size).toBe(3);

		// but chunk group indexes are per group
		expect(compilation.entrypoints.get("one").getModulePreOrderIndex(shared)).toBe(1);
		expect(compilation.entrypoints.get("two").getModulePreOrderIndex(shared)).toBe(1);
	});

	it("handles circular dependencies without looping", async () => {
		const { compilation, dir } = await compile({
			"entry.js": "require('./a');",
			"a.js": "require('./b'); exports.a = 1;",
			"b.js": "require('./a'); exports.b = 1;"
		});
		const { chunkGraph, moduleGraph } = compilation;
		const a = findModule(compilation, dir, "a.js");
		const b = findModule(compilation, dir, "b.js");
		const chunk = compilation.entrypoints.get("main").getEntrypointChunk();

		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(3);
		expect(moduleGraph.getPreOrderIndex(a)).toBeLessThan(
			moduleGraph.getPreOrderIndex(b)
		);
		expect(moduleGraph.getPostOrderIndex(b)).toBeLessThan(
			moduleGraph.getPostOrderIndex(a)
		);
	});
});
