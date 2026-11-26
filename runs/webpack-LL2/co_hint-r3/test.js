const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

describe("buildChunkGraph processQueue (via webpack)", () => {
	let dir;

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL2-"));
	});

	afterEach(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const build = (files, extra = {}) =>
		new Promise((resolve, reject) => {
			for (const name of Object.keys(files)) {
				fs.writeFileSync(path.join(dir, name), files[name]);
			}
			const compiler = webpack({
				mode: "none",
				devtool: false,
				context: dir,
				entry: { main: "./a.js" },
				output: { path: path.join(dir, "dist") },
				optimization: { concatenateModules: false },
				...extra
			});
			compiler.run((err, stats) => {
				if (err) return reject(err);
				compiler.close(err2 => {
					if (err2) return reject(err2);
					if (stats.hasErrors()) {
						return reject(new Error(stats.toString({ all: false, errors: true })));
					}
					resolve(stats.compilation);
				});
			});
		});

	const findModule = (compilation, name) =>
		Array.from(compilation.modules).find(
			m => m.resource && path.basename(m.resource) === name
		);

	it("assigns pre and post order indices in depth-first order", async () => {
		const compilation = await build({
			"a.js": 'require("./b.js"); require("./c.js");',
			"b.js": 'require("./d.js");',
			"c.js": "module.exports = 1;",
			"d.js": "module.exports = 2;"
		});
		const { moduleGraph } = compilation;
		const [a, b, c, d] = ["a.js", "b.js", "c.js", "d.js"].map(n =>
			findModule(compilation, n)
		);
		expect(moduleGraph.getPreOrderIndex(a)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(1);
		expect(moduleGraph.getPreOrderIndex(d)).toBe(2);
		expect(moduleGraph.getPreOrderIndex(c)).toBe(3);

		expect(moduleGraph.getPostOrderIndex(d)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(b)).toBe(1);
		expect(moduleGraph.getPostOrderIndex(c)).toBe(2);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(3);
	});

	it("sets chunk group indices consistent with module graph indices", async () => {
		const compilation = await build({
			"a.js": 'require("./b.js"); require("./c.js");',
			"b.js": "module.exports = 1;",
			"c.js": "module.exports = 2;"
		});
		const entrypoint = compilation.entrypoints.get("main");
		const [a, b, c] = ["a.js", "b.js", "c.js"].map(n =>
			findModule(compilation, n)
		);
		expect(entrypoint.getModulePreOrderIndex(a)).toBe(0);
		expect(entrypoint.getModulePreOrderIndex(b)).toBe(1);
		expect(entrypoint.getModulePreOrderIndex(c)).toBe(2);
		expect(entrypoint.getModulePostOrderIndex(b)).toBe(0);
		expect(entrypoint.getModulePostOrderIndex(c)).toBe(1);
		expect(entrypoint.getModulePostOrderIndex(a)).toBe(2);
	});

	it("connects the entry module to the chunk and as entry module", async () => {
		const compilation = await build({
			"a.js": 'require("./b.js");',
			"b.js": "module.exports = 1;"
		});
		const { chunkGraph } = compilation;
		const entrypoint = compilation.entrypoints.get("main");
		const chunk = entrypoint.chunks[0];
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		expect(chunkGraph.isModuleInChunk(a, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(b, chunk)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(a, chunk)).toBe(true);
		expect(chunkGraph.isEntryModuleInChunk(b, chunk)).toBe(false);
		expect(chunkGraph.getNumberOfEntryModules(chunk)).toBe(1);
	});

	it("visits a module shared by several parents only once", async () => {
		const compilation = await build({
			"a.js": 'require("./b.js"); require("./c.js");',
			"b.js": 'require("./d.js");',
			"c.js": 'require("./d.js");',
			"d.js": "module.exports = 1;"
		});
		const { moduleGraph, chunkGraph } = compilation;
		const [a, b, c, d] = ["a.js", "b.js", "c.js", "d.js"].map(n =>
			findModule(compilation, n)
		);
		expect(moduleGraph.getPreOrderIndex(a)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(1);
		expect(moduleGraph.getPreOrderIndex(d)).toBe(2);
		expect(moduleGraph.getPreOrderIndex(c)).toBe(3);
		expect(moduleGraph.getPostOrderIndex(d)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(b)).toBe(1);
		expect(moduleGraph.getPostOrderIndex(c)).toBe(2);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(3);
		const chunk = compilation.entrypoints.get("main").chunks[0];
		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(4);
		expect(chunkGraph.isModuleInChunk(d, chunk)).toBe(true);
	});

	it("puts modules of async blocks into their own chunk", async () => {
		const compilation = await build({
			"a.js": 'import("./b.js"); require("./c.js");',
			"b.js": 'require("./d.js"); module.exports = 1;',
			"c.js": 'require("./d.js");',
			"d.js": "module.exports = 2;"
		});
		const { chunkGraph } = compilation;
		const [a, b, c, d] = ["a.js", "b.js", "c.js", "d.js"].map(n =>
			findModule(compilation, n)
		);
		const mainChunk = compilation.entrypoints.get("main").chunks[0];
		expect(compilation.chunks.size).toBe(2);
		const asyncChunk = Array.from(compilation.chunks).find(
			ch => ch !== mainChunk
		);
		expect(chunkGraph.isModuleInChunk(a, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(c, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(d, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(b, mainChunk)).toBe(false);
		expect(chunkGraph.isModuleInChunk(b, asyncChunk)).toBe(true);
		// d is already available from the parent chunk group
		expect(chunkGraph.isModuleInChunk(d, asyncChunk)).toBe(false);
		// every module got indices
		for (const m of [a, b, c, d]) {
			expect(compilation.moduleGraph.getPreOrderIndex(m)).toBeDefined();
			expect(compilation.moduleGraph.getPostOrderIndex(m)).toBeDefined();
		}
	});

	it("handles circular dependencies without looping and assigns unique indices", async () => {
		const compilation = await build({
			"a.js": 'require("./b.js");',
			"b.js": 'require("./a.js");'
		});
		const { moduleGraph } = compilation;
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		expect(moduleGraph.getPreOrderIndex(a)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(1);
		expect(moduleGraph.getPostOrderIndex(b)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(1);
	});
});
