const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

/** @type {string[]} */
const tmpDirs = [];

const createProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL1-"));
	tmpDirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const build = (files, extra = {}) => {
	const dir = createProject(files);
	const options = {
		context: dir,
		entry: "./index.js",
		mode: "development",
		devtool: false,
		target: "node",
		output: { path: path.join(dir, "dist") },
		optimization: {
			concatenateModules: false,
			splitChunks: false,
			minimize: false,
			...(extra.optimization || {})
		},
		module: extra.module
	};
	return new Promise((resolve, reject) => {
		webpack(options, (err, stats) => {
			if (err) return reject(err);
			if (stats.hasErrors()) {
				return reject(new Error(stats.toString({ all: false, errors: true })));
			}
			resolve(stats.compilation);
		});
	});
};

const moduleNames = (compilation, chunk) =>
	Array.from(compilation.chunkGraph.getChunkModules(chunk))
		.filter((m) => m.resource)
		.map((m) => path.basename(m.resource))
		.sort();

const findChunkWithModule = (compilation, name) =>
	Array.from(compilation.chunks).find((c) =>
		moduleNames(compilation, c).includes(name)
	);

afterAll(() => {
	for (const dir of tmpDirs) {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

describe("buildChunkGraph processBlock", () => {
	it("adds all synchronously referenced modules to the same chunk", async () => {
		const compilation = await build({
			"index.js": "require('./a'); require('./b'); module.exports = 1;",
			"a.js": "require('./c'); module.exports = 'a';",
			"b.js": "module.exports = 'b';",
			"c.js": "module.exports = 'c';"
		});
		expect(compilation.chunks.size).toBe(1);
		const [chunk] = Array.from(compilation.chunks);
		expect(moduleNames(compilation, chunk)).toEqual([
			"a.js",
			"b.js",
			"c.js",
			"index.js"
		]);
	});

	it("traverses async blocks and creates a separate chunk", async () => {
		const compilation = await build({
			"index.js": "import('./async').then(function(){});",
			"async.js": "module.exports = 'async';"
		});
		expect(compilation.chunks.size).toBe(2);
		const mainChunk = findChunkWithModule(compilation, "index.js");
		const asyncChunk = findChunkWithModule(compilation, "async.js");
		expect(mainChunk).toBeDefined();
		expect(asyncChunk).toBeDefined();
		expect(mainChunk).not.toBe(asyncChunk);
		expect(moduleNames(compilation, mainChunk)).toEqual(["index.js"]);
		expect(moduleNames(compilation, asyncChunk)).toEqual(["async.js"]);
	});

	it("handles nested async blocks", async () => {
		const compilation = await build({
			"index.js": "import('./one');",
			"one.js": "import('./two'); module.exports = 1;",
			"two.js": "module.exports = 2;"
		});
		expect(compilation.chunks.size).toBe(3);
		const c1 = findChunkWithModule(compilation, "one.js");
		const c2 = findChunkWithModule(compilation, "two.js");
		expect(c1).not.toBe(c2);
		expect(moduleNames(compilation, c1)).toEqual(["one.js"]);
		expect(moduleNames(compilation, c2)).toEqual(["two.js"]);
	});

	it("skips modules already available from parent chunks", async () => {
		const compilation = await build({
			"index.js": "require('./shared'); import('./async');",
			"async.js": "require('./shared'); require('./own'); module.exports = 1;",
			"shared.js": "module.exports = 'shared';",
			"own.js": "module.exports = 'own';"
		});
		const mainChunk = findChunkWithModule(compilation, "index.js");
		const asyncChunk = findChunkWithModule(compilation, "async.js");
		expect(moduleNames(compilation, mainChunk)).toEqual([
			"index.js",
			"shared.js"
		]);
		expect(moduleNames(compilation, asyncChunk)).toEqual([
			"async.js",
			"own.js"
		]);
	});

	it("handles circular dependencies", async () => {
		const compilation = await build({
			"index.js": "require('./a');",
			"a.js": "exports.b = require('./b');",
			"b.js": "require('./a'); exports.x = 1;"
		});
		expect(compilation.chunks.size).toBe(1);
		const [chunk] = Array.from(compilation.chunks);
		expect(moduleNames(compilation, chunk)).toEqual([
			"a.js",
			"b.js",
			"index.js"
		]);
	});

	it("assigns pre-order indices in source order", async () => {
		const compilation = await build({
			"index.js": "require('./a'); require('./b');",
			"a.js": "require('./c'); module.exports = 'a';",
			"b.js": "module.exports = 'b';",
			"c.js": "module.exports = 'c';"
		});
		const { moduleGraph } = compilation;
		const byName = {};
		for (const m of compilation.modules) {
			if (m.resource) byName[path.basename(m.resource)] = m;
		}
		const pre = (n) => moduleGraph.getPreOrderIndex(byName[n]);
		const post = (n) => moduleGraph.getPostOrderIndex(byName[n]);
		expect(pre("index.js")).toBe(0);
		expect(pre("a.js")).toBeLessThan(pre("c.js"));
		expect(pre("c.js")).toBeLessThan(pre("b.js"));
		expect(post("c.js")).toBeLessThan(post("a.js"));
		expect(post("a.js")).toBeLessThan(post("b.js"));
		expect(post("b.js")).toBeLessThan(post("index.js"));
	});

	it("does not add modules behind inactive connections", async () => {
		const compilation = await build(
			{
				"index.js": "import { a } from './barrel'; console.log(a);",
				"barrel.js": "export { a } from './a'; export { b } from './b';",
				"a.js": "export const a = 'a';",
				"b.js": "export const b = 'b';"
			},
			{
				optimization: {
					usedExports: true,
					sideEffects: true,
					providedExports: true
				},
				module: {
					rules: [{ test: /barrel\.js$/, sideEffects: false }]
				}
			}
		);
		const [chunk] = Array.from(compilation.chunks);
		const names = moduleNames(compilation, chunk);
		expect(names).toContain("index.js");
		expect(names).toContain("a.js");
		expect(names).not.toContain("b.js");
	});

	it("shares one async chunk module between multiple import() calls", async () => {
		const compilation = await build({
			"index.js": "import('./async'); import('./async');",
			"async.js": "module.exports = 'async';"
		});
		const withAsync = Array.from(compilation.chunks).filter((c) =>
			moduleNames(compilation, c).includes("async.js")
		);
		expect(withAsync.length).toBe(1);
	});
});
