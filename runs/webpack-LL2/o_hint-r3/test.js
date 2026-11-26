const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

/**
 * Writes the given files to a temp dir, runs webpack on them and resolves
 * with the finished compilation.
 */
const build = (files, entry, extraOptions = {}) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL2-"));
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	const options = {
		mode: "development",
		devtool: false,
		cache: false,
		context: dir,
		entry,
		output: { path: path.join(dir, "dist") },
		...extraOptions
	};
	return new Promise((resolve, reject) => {
		webpack(options, (err, stats) => {
			if (err) {
				fs.rmSync(dir, { recursive: true, force: true });
				return reject(err);
			}
			const compilation = stats.compilation;
			const result = { compilation, dir, stats };
			fs.rmSync(dir, { recursive: true, force: true });
			resolve(result);
		});
	});
};

const findModule = (compilation, name) => {
	for (const m of compilation.modules) {
		if (m.resource && path.basename(m.resource) === name) return m;
	}
	throw new Error(`module ${name} not found`);
};

describe("buildChunkGraph processQueue", () => {
	const files = {
		"entry.js": 'import "./a.js";\nimport "./b.js";\nimport("./d.js");\n',
		"a.js": 'import "./c.js";\nexport default 1;\n',
		"b.js": 'import "./c.js";\nexport default 2;\n',
		"c.js": "export default 3;\n",
		"d.js": 'import "./a.js";\nexport default 4;\n'
	};

	let compilation;

	beforeAll(async () => {
		({ compilation } = await build(files, "./entry.js"));
	});

	it("compiles without errors", () => {
		expect(compilation.errors).toHaveLength(0);
	});

	it("connects the entry module to the entry chunk as entry module", () => {
		const { chunkGraph } = compilation;
		const entryModule = findModule(compilation, "entry.js");
		const entrypoint = compilation.entrypoints.get("main");
		const chunk = entrypoint.chunks[0];
		expect(chunkGraph.isModuleInChunk(entryModule, chunk)).toBe(true);
		expect(chunkGraph.getNumberOfEntryModules(chunk)).toBe(1);
		expect(chunkGraph.isEntryModuleInChunk(entryModule, chunk)).toBe(true);
	});

	it("adds each sync module to the entry chunk exactly once", () => {
		const { chunkGraph } = compilation;
		const chunk = compilation.entrypoints.get("main").chunks[0];
		const names = Array.from(chunkGraph.getChunkModulesIterable(chunk))
			.map(m => path.basename(m.resource))
			.sort();
		expect(names).toEqual(["a.js", "b.js", "c.js", "entry.js"]);
	});

	it("does not put async modules in the entry chunk", () => {
		const { chunkGraph } = compilation;
		const chunk = compilation.entrypoints.get("main").chunks[0];
		const d = findModule(compilation, "d.js");
		expect(chunkGraph.isModuleInChunk(d, chunk)).toBe(false);
		expect(compilation.chunks.size).toBe(2);
	});

	it("assigns pre order indices in depth-first order", () => {
		const { moduleGraph } = compilation;
		const entry = findModule(compilation, "entry.js");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		const c = findModule(compilation, "c.js");
		expect(moduleGraph.getPreOrderIndex(entry)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(a)).toBeGreaterThan(
			moduleGraph.getPreOrderIndex(entry)
		);
		expect(moduleGraph.getPreOrderIndex(c)).toBeGreaterThan(
			moduleGraph.getPreOrderIndex(a)
		);
		expect(moduleGraph.getPreOrderIndex(b)).toBeGreaterThan(
			moduleGraph.getPreOrderIndex(a)
		);
	});

	it("assigns post order indices with children before parents", () => {
		const { moduleGraph } = compilation;
		const entry = findModule(compilation, "entry.js");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		const c = findModule(compilation, "c.js");
		const post = m => moduleGraph.getPostOrderIndex(m);
		expect(post(c)).toBeLessThan(post(a));
		expect(post(a)).toBeLessThan(post(b));
		expect(post(b)).toBeLessThan(post(entry));
	});

	it("assigns unique global pre and post order indices to every module", () => {
		const { moduleGraph } = compilation;
		const pre = [];
		const post = [];
		for (const m of compilation.modules) {
			pre.push(moduleGraph.getPreOrderIndex(m));
			post.push(moduleGraph.getPostOrderIndex(m));
		}
		for (const i of [...pre, ...post]) {
			expect(typeof i).toBe("number");
		}
		expect(new Set(pre).size).toBe(pre.length);
		expect(new Set(post).size).toBe(post.length);
		expect(Math.min(...pre)).toBe(0);
		expect(Math.min(...post)).toBe(0);
	});

	it("sets chunk group local pre and post order indices", () => {
		const entrypoint = compilation.entrypoints.get("main");
		const entry = findModule(compilation, "entry.js");
		const a = findModule(compilation, "a.js");
		const c = findModule(compilation, "c.js");
		expect(entrypoint.getModulePreOrderIndex(entry)).toBe(0);
		expect(entrypoint.getModulePreOrderIndex(a)).toBe(1);
		expect(entrypoint.getModulePreOrderIndex(c)).toBe(2);
		expect(entrypoint.getModulePostOrderIndex(c)).toBe(0);
		expect(entrypoint.getModulePostOrderIndex(a)).toBe(1);
		expect(entrypoint.getModulePostOrderIndex(entry)).toBe(3);
	});

	it("starts local indices at zero in async chunk groups", () => {
		const d = findModule(compilation, "d.js");
		const asyncGroup = compilation.chunkGroups.find(
			g => !compilation.entrypoints.has(g.name) && g.getModulePreOrderIndex(d) !== undefined
		);
		expect(asyncGroup).toBeDefined();
		expect(asyncGroup.getModulePreOrderIndex(d)).toBe(0);
		expect(asyncGroup.getModulePostOrderIndex(d)).toBeDefined();
	});

	it("skips modules already available from parent chunks in async chunk", () => {
		const { chunkGraph } = compilation;
		const d = findModule(compilation, "d.js");
		const a = findModule(compilation, "a.js");
		const asyncChunk = Array.from(chunkGraph.getModuleChunksIterable(d))[0];
		expect(chunkGraph.isModuleInChunk(d, asyncChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(a, asyncChunk)).toBe(false);
	});
});

describe("buildChunkGraph processQueue with multiple entries", () => {
	it("keeps local indices per entrypoint and global indices unique", async () => {
		const { compilation } = await build(
			{
				"e1.js": 'import "./shared.js";\n',
				"e2.js": 'import "./shared.js";\n',
				"shared.js": "export default 1;\n"
			},
			{ one: "./e1.js", two: "./e2.js" }
		);
		expect(compilation.errors).toHaveLength(0);
		const { moduleGraph, chunkGraph } = compilation;
		const e1 = findModule(compilation, "e1.js");
		const e2 = findModule(compilation, "e2.js");
		const shared = findModule(compilation, "shared.js");
		const one = compilation.entrypoints.get("one");
		const two = compilation.entrypoints.get("two");

		expect(one.getModulePreOrderIndex(e1)).toBe(0);
		expect(one.getModulePreOrderIndex(shared)).toBe(1);
		expect(two.getModulePreOrderIndex(e2)).toBe(0);
		expect(two.getModulePreOrderIndex(shared)).toBe(1);
		expect(one.getModulePostOrderIndex(shared)).toBe(0);
		expect(one.getModulePostOrderIndex(e1)).toBe(1);
		expect(two.getModulePostOrderIndex(shared)).toBe(0);
		expect(two.getModulePostOrderIndex(e2)).toBe(1);

		// shared module is in both chunks, but has a single global index
		expect(chunkGraph.getNumberOfModuleChunks(shared)).toBe(2);
		const pre = [e1, e2, shared].map(m => moduleGraph.getPreOrderIndex(m));
		const post = [e1, e2, shared].map(m => moduleGraph.getPostOrderIndex(m));
		expect(new Set(pre).size).toBe(3);
		expect(new Set(post).size).toBe(3);
	});
});
