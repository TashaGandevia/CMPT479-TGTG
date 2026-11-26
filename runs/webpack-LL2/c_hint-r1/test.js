const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const write = (dir, name, content) => {
	fs.writeFileSync(path.join(dir, name), content);
};

const run = options =>
	new Promise((resolve, reject) => {
		webpack(options, (err, stats) => {
			if (err) return reject(err);
			if (stats.hasErrors()) {
				return reject(new Error(stats.toString({ all: false, errors: true })));
			}
			resolve(stats.compilation);
		});
	});

const findModule = (compilation, name) => {
	for (const m of compilation.modules) {
		if (m.resource && path.basename(m.resource) === name) return m;
	}
	return undefined;
};

describe("buildChunkGraph processQueue", () => {
	let dir;

	beforeAll(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL2-"));
		write(
			dir,
			"entry.js",
			'import "./a.js";\nimport "./b.js";\nimport("./d.js");\nconsole.log("entry");\n'
		);
		write(dir, "a.js", 'import "./c.js";\nconsole.log("a");\n');
		write(dir, "b.js", 'console.log("b");\n');
		write(dir, "c.js", 'console.log("c");\n');
		write(dir, "d.js", 'import "./c.js";\nconsole.log("d");\n');
		write(dir, "entry2.js", 'import "./c.js";\nconsole.log("entry2");\n');
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const baseConfig = entry => ({
		mode: "development",
		devtool: false,
		context: dir,
		entry,
		output: { path: path.join(dir, "dist") },
		optimization: {
			concatenateModules: false,
			splitChunks: false,
			runtimeChunk: false
		}
	});

	it("adds modules to the entry chunk and connects the entry module", async () => {
		const compilation = await run(baseConfig({ main: "./entry.js" }));
		const { chunkGraph } = compilation;
		const entryMod = findModule(compilation, "entry.js");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		const c = findModule(compilation, "c.js");
		const d = findModule(compilation, "d.js");
		const mainChunk = compilation.namedChunks.get("main");

		expect(chunkGraph.isModuleInChunk(entryMod, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(a, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(b, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(c, mainChunk)).toBe(true);
		// async module is not in the entry chunk
		expect(chunkGraph.isModuleInChunk(d, mainChunk)).toBe(false);

		expect(chunkGraph.getNumberOfEntryModules(mainChunk)).toBe(1);
		expect(chunkGraph.isEntryModuleInChunk(entryMod, mainChunk)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(a, mainChunk)).toBe(false);
	});

	it("puts async modules in their own chunk and skips modules already available", async () => {
		const compilation = await run(baseConfig({ main: "./entry.js" }));
		const { chunkGraph } = compilation;
		const d = findModule(compilation, "d.js");
		const c = findModule(compilation, "c.js");
		const mainChunk = compilation.namedChunks.get("main");

		const dChunks = Array.from(chunkGraph.getModuleChunksIterable(d));
		expect(dChunks).toHaveLength(1);
		expect(dChunks[0]).not.toBe(mainChunk);
		// c is already available from the parent chunk, so not duplicated
		expect(chunkGraph.isModuleInChunk(c, dChunks[0])).toBe(false);
		expect(chunkGraph.getNumberOfEntryModules(dChunks[0])).toBe(0);
		expect(compilation.chunks.size).toBe(2);
	});

	it("assigns pre-order indices in depth-first order", async () => {
		const compilation = await run(baseConfig({ main: "./entry.js" }));
		const { moduleGraph } = compilation;
		const idx = name =>
			moduleGraph.getPreOrderIndex(findModule(compilation, name));
		expect(idx("entry.js")).toBe(0);
		expect(idx("entry.js")).toBeLessThan(idx("a.js"));
		expect(idx("a.js")).toBeLessThan(idx("c.js"));
		expect(idx("entry.js")).toBeLessThan(idx("b.js"));
		// every module has a defined, unique index
		const all = Array.from(compilation.modules).map(m =>
			moduleGraph.getPreOrderIndex(m)
		);
		expect(all.every(i => typeof i === "number")).toBe(true);
		expect(new Set(all).size).toBe(all.length);
	});

	it("assigns post-order indices with children before parents", async () => {
		const compilation = await run(baseConfig({ main: "./entry.js" }));
		const { moduleGraph } = compilation;
		const idx = name =>
			moduleGraph.getPostOrderIndex(findModule(compilation, name));
		expect(idx("c.js")).toBeLessThan(idx("a.js"));
		expect(idx("a.js")).toBeLessThan(idx("entry.js"));
		expect(idx("b.js")).toBeLessThan(idx("entry.js"));
		const all = Array.from(compilation.modules).map(m =>
			moduleGraph.getPostOrderIndex(m)
		);
		expect(all.every(i => typeof i === "number")).toBe(true);
		expect(new Set(all).size).toBe(all.length);
	});

	it("sets chunk group pre/post order indices", async () => {
		const compilation = await run(baseConfig({ main: "./entry.js" }));
		const entrypoint = compilation.entrypoints.get("main");
		const entryMod = findModule(compilation, "entry.js");
		const a = findModule(compilation, "a.js");
		const c = findModule(compilation, "c.js");

		expect(entrypoint.getModulePreOrderIndex(entryMod)).toBe(0);
		expect(entrypoint.getModulePreOrderIndex(a)).toBeLessThan(
			entrypoint.getModulePreOrderIndex(c)
		);
		expect(entrypoint.getModulePostOrderIndex(c)).toBeLessThan(
			entrypoint.getModulePostOrderIndex(a)
		);
		expect(entrypoint.getModulePostOrderIndex(a)).toBeLessThan(
			entrypoint.getModulePostOrderIndex(entryMod)
		);
	});

	it("handles multiple entries sharing a module", async () => {
		const compilation = await run(
			baseConfig({ main: "./entry.js", other: "./entry2.js" })
		);
		const { chunkGraph, moduleGraph } = compilation;
		const c = findModule(compilation, "c.js");
		const mainChunk = compilation.namedChunks.get("main");
		const otherChunk = compilation.namedChunks.get("other");

		expect(chunkGraph.isModuleInChunk(c, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(c, otherChunk)).toBe(true);
		expect(chunkGraph.getNumberOfEntryModules(otherChunk)).toBe(1);
		expect(
			chunkGraph.isEntryModuleInChunk(
				findModule(compilation, "entry2.js"),
				otherChunk
			)
		).toBe(true);

		// each entrypoint gets its own chunk group indices
		expect(
			compilation.entrypoints.get("other").getModulePreOrderIndex(c)
		).toBeDefined();
		expect(
			compilation.entrypoints.get("main").getModulePreOrderIndex(c)
		).toBeDefined();
		// global index is set only once
		expect(typeof moduleGraph.getPreOrderIndex(c)).toBe("number");
		expect(typeof moduleGraph.getPostOrderIndex(c)).toBe("number");
	});
});
