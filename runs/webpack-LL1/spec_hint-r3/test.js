const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const tmpDirs = [];

const createProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL1-"));
	tmpDirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		const file = path.join(dir, name);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, content);
	}
	return dir;
};

const runWebpack = (dir, extra = {}) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "development",
			devtool: false,
			cache: false,
			context: dir,
			entry: "./entry.js",
			target: "node",
			output: { path: path.join(dir, "dist") },
			optimization: {
				concatenateModules: false,
				minimize: false,
				...(extra.optimization || {})
			},
			...Object.fromEntries(
				Object.entries(extra).filter(([k]) => k !== "optimization")
			),
			infrastructureLogging: { level: "none" }
		});
		compiler.run((err, stats) => {
			if (err) {
				return compiler.close(() => reject(err));
			}
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(stats);
			});
		});
	});

const moduleNames = (compilation, chunk) =>
	Array.from(compilation.chunkGraph.getChunkModulesIterable(chunk))
		.map((m) => m.resource && path.basename(m.resource))
		.filter(Boolean)
		.sort();

const allModuleNames = (compilation) => {
	const names = [];
	for (const chunk of compilation.chunks) {
		names.push(...moduleNames(compilation, chunk));
	}
	return names;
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

describe("processBlock (via buildChunkGraph)", () => {
	jest.setTimeout(60000);

	it("adds statically imported modules to the entry chunk", async () => {
		const dir = createProject({
			"entry.js": 'import { a } from "./a"; import { b } from "./b"; console.log(a, b);',
			"a.js": "export const a = 1;",
			"b.js": "export const b = 2;"
		});
		const stats = await runWebpack(dir);
		const { compilation } = stats;
		expect(stats.hasErrors()).toBe(false);
		expect(compilation.chunks.size).toBe(1);
		const [chunk] = compilation.chunks;
		expect(moduleNames(compilation, chunk)).toEqual([
			"a.js",
			"b.js",
			"entry.js"
		]);
	});

	it("creates a separate chunk for async blocks and traverses their modules", async () => {
		const dir = createProject({
			"entry.js": 'import(/* webpackChunkName: "bchunk" */ "./b");',
			"b.js": 'import { c } from "./c"; export const b = c;',
			"c.js": "export const c = 1;"
		});
		const stats = await runWebpack(dir);
		const { compilation } = stats;
		expect(stats.hasErrors()).toBe(false);
		const bChunk = compilation.namedChunks.get("bchunk");
		expect(bChunk).toBeDefined();
		expect(moduleNames(compilation, bChunk)).toEqual(["b.js", "c.js"]);
		const mainChunk = Array.from(compilation.chunks).find(
			(c) => c !== bChunk
		);
		expect(moduleNames(compilation, mainChunk)).toEqual(["entry.js"]);
	});

	it("skips modules already available from parent chunks in async chunks", async () => {
		const dir = createProject({
			"entry.js":
				'import { a } from "./a"; console.log(a); import(/* webpackChunkName: "bchunk" */ "./b");',
			"a.js": "export const a = 1;",
			"b.js": 'import { a } from "./a"; import { c } from "./c"; export default a + c;',
			"c.js": "export const c = 3;"
		});
		const stats = await runWebpack(dir);
		const { compilation } = stats;
		expect(stats.hasErrors()).toBe(false);
		const bChunk = compilation.namedChunks.get("bchunk");
		expect(moduleNames(compilation, bChunk)).toEqual(["b.js", "c.js"]);
		const mainChunk = Array.from(compilation.chunks).find(
			(c) => c !== bChunk
		);
		expect(moduleNames(compilation, mainChunk)).toEqual([
			"a.js",
			"entry.js"
		]);
	});

	it("handles nested async blocks (blocks inside blocks)", async () => {
		const dir = createProject({
			"entry.js":
				'import { a } from "./a"; console.log(a); import(/* webpackChunkName: "bchunk" */ "./b");',
			"a.js": "export const a = 1;",
			"b.js":
				'import(/* webpackChunkName: "cchunk" */ "./c"); export const b = 2;',
			"c.js": 'import { a } from "./a"; export const c = a;'
		});
		const stats = await runWebpack(dir);
		const { compilation } = stats;
		expect(stats.hasErrors()).toBe(false);
		const bChunk = compilation.namedChunks.get("bchunk");
		const cChunk = compilation.namedChunks.get("cchunk");
		expect(moduleNames(compilation, bChunk)).toEqual(["b.js"]);
		expect(moduleNames(compilation, cChunk)).toEqual(["c.js"]);
		expect(compilation.chunks.size).toBe(3);
	});

	it("handles multiple async blocks in the same module", async () => {
		const dir = createProject({
			"entry.js":
				'import(/* webpackChunkName: "x" */ "./x"); import(/* webpackChunkName: "y" */ "./y");',
			"x.js": 'import "./shared"; export const x = 1;',
			"y.js": 'import "./shared"; export const y = 1;',
			"shared.js": "export const s = 1;"
		});
		const stats = await runWebpack(dir);
		const { compilation } = stats;
		expect(stats.hasErrors()).toBe(false);
		const x = compilation.namedChunks.get("x");
		const y = compilation.namedChunks.get("y");
		expect(moduleNames(compilation, x)).toContain("x.js");
		expect(moduleNames(compilation, y)).toContain("y.js");
		expect(allModuleNames(compilation)).toEqual(
			expect.arrayContaining(["entry.js", "x.js", "y.js", "shared.js"])
		);
	});

	it("handles circular dependencies without duplicating modules", async () => {
		const dir = createProject({
			"entry.js": 'import { a } from "./a"; console.log(a);',
			"a.js": 'import { b } from "./b"; export const a = () => b;',
			"b.js": 'import { a } from "./a"; export const b = () => a;'
		});
		const stats = await runWebpack(dir);
		const { compilation } = stats;
		expect(stats.hasErrors()).toBe(false);
		expect(compilation.chunks.size).toBe(1);
		const [chunk] = compilation.chunks;
		expect(moduleNames(compilation, chunk)).toEqual([
			"a.js",
			"b.js",
			"entry.js"
		]);
	});

	it("does not add modules behind inactive connections", async () => {
		const dir = createProject({
			"entry.js": 'import { used } from "./lib/index.js"; console.log(used);',
			"lib/index.js":
				'export { used } from "./used"; export { unused } from "./unused";',
			"lib/used.js": "export const used = 1;",
			"lib/unused.js": "export const unused = 2;"
		});
		const stats = await runWebpack(dir, {
			mode: "production",
			module: {
				rules: [{ test: /lib/, sideEffects: false }]
			},
			optimization: {
				sideEffects: true,
				usedExports: true,
				concatenateModules: false,
				minimize: false
			}
		});
		const { compilation } = stats;
		expect(stats.hasErrors()).toBe(false);
		const names = allModuleNames(compilation);
		expect(names).toContain("entry.js");
		expect(names).toContain("used.js");
		expect(names).not.toContain("unused.js");
	});

	it("keeps modules whose connections are active in nested chunk groups", async () => {
		const dir = createProject({
			"entry.js": 'import("./b").then(m => console.log(m));',
			"b.js": 'import { c } from "./c"; export const b = c;',
			"c.js": "export const c = 1;"
		});
		const stats = await runWebpack(dir);
		const { compilation } = stats;
		expect(stats.hasErrors()).toBe(false);
		expect(allModuleNames(compilation).sort()).toEqual([
			"b.js",
			"c.js",
			"entry.js"
		]);
		expect(compilation.chunks.size).toBe(2);
	});
});
