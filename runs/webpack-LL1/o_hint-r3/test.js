"use strict";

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

const build = (files) =>
	new Promise((resolve, reject) => {
		const dir = createProject(files);
		const compiler = webpack(
			{
				mode: "none",
				context: dir,
				entry: "./index.js",
				devtool: false,
				cache: false,
				output: { path: path.join(dir, "dist") },
				optimization: {
					concatenateModules: false,
					splitChunks: false,
					runtimeChunk: false,
					minimize: false
				},
				infrastructureLogging: { level: "none" }
			},
			(err, stats) => {
				if (err) return reject(err);
				resolve(stats.compilation);
			}
		);
		if (!compiler) reject(new Error("compiler not created"));
	});

const chunkModuleNames = (compilation, chunk) =>
	Array.from(compilation.chunkGraph.getChunkModulesIterable(chunk))
		.filter((m) => m.resource)
		.map((m) => path.basename(m.resource))
		.sort();

const findModule = (compilation, name) =>
	Array.from(compilation.modules).find(
		(m) => m.resource && path.basename(m.resource) === name
	);

describe("buildChunkGraph processBlock", () => {
	afterAll(() => {
		for (const dir of tmpDirs) {
			try {
				fs.rmSync(dir, { recursive: true, force: true });
			} catch (_err) {
				// ignore
			}
		}
	});

	it("adds all statically referenced modules to the entry chunk", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; import "./b";',
			"a.js": 'import "./c"; export default 1;',
			"b.js": "export default 2;",
			"c.js": "export default 3;"
		});
		expect(compilation.errors).toHaveLength(0);
		expect(compilation.chunks.size).toBe(1);
		const chunk = Array.from(compilation.chunks)[0];
		expect(chunkModuleNames(compilation, chunk)).toEqual([
			"a.js",
			"b.js",
			"c.js",
			"index.js"
		]);
	});

	it("creates a separate chunk for modules behind an async block", async () => {
		const compilation = await build({
			"index.js": 'import(/* webpackChunkName: "async" */ "./async");',
			"async.js": 'import "./own"; export default 1;',
			"own.js": "export default 2;"
		});
		expect(compilation.errors).toHaveLength(0);
		expect(compilation.chunks.size).toBe(2);
		const main = compilation.namedChunks.get("main");
		const async = compilation.namedChunks.get("async");
		expect(chunkModuleNames(compilation, main)).toEqual(["index.js"]);
		expect(chunkModuleNames(compilation, async)).toEqual([
			"async.js",
			"own.js"
		]);
	});

	it("skips modules already available from the parent chunk in async chunks", async () => {
		const compilation = await build({
			"index.js":
				'import "./shared"; import(/* webpackChunkName: "async" */ "./async");',
			"async.js": 'import "./shared"; import "./own"; export default 1;',
			"shared.js": "export default 1;",
			"own.js": "export default 2;"
		});
		expect(compilation.errors).toHaveLength(0);
		const main = compilation.namedChunks.get("main");
		const async = compilation.namedChunks.get("async");
		expect(chunkModuleNames(compilation, main)).toEqual([
			"index.js",
			"shared.js"
		]);
		expect(chunkModuleNames(compilation, async)).toEqual([
			"async.js",
			"own.js"
		]);
	});

	it("places a module used only in an async chunk into that chunk", async () => {
		const compilation = await build({
			"index.js": 'import(/* webpackChunkName: "async" */ "./async");',
			"async.js": 'import "./only"; export default 1;',
			"only.js": "export default 1;"
		});
		const main = compilation.namedChunks.get("main");
		const async = compilation.namedChunks.get("async");
		const only = findModule(compilation, "only.js");
		expect(compilation.chunkGraph.isModuleInChunk(only, async)).toBe(true);
		expect(compilation.chunkGraph.isModuleInChunk(only, main)).toBe(false);
	});

	it("traverses nested async blocks", async () => {
		const compilation = await build({
			"index.js": 'import(/* webpackChunkName: "a1" */ "./a1");',
			"a1.js":
				'import "./x1"; import(/* webpackChunkName: "a2" */ "./a2"); export default 1;',
			"a2.js": 'import "./x2"; export default 2;',
			"x1.js": "export default 1;",
			"x2.js": "export default 2;"
		});
		expect(compilation.errors).toHaveLength(0);
		expect(compilation.chunks.size).toBe(3);
		expect(
			chunkModuleNames(compilation, compilation.namedChunks.get("main"))
		).toEqual(["index.js"]);
		expect(
			chunkModuleNames(compilation, compilation.namedChunks.get("a1"))
		).toEqual(["a1.js", "x1.js"]);
		expect(
			chunkModuleNames(compilation, compilation.namedChunks.get("a2"))
		).toEqual(["a2.js", "x2.js"]);
	});

	it("handles multiple async blocks in one module", async () => {
		const compilation = await build({
			"index.js":
				'import(/* webpackChunkName: "p" */ "./p"); import(/* webpackChunkName: "q" */ "./q");',
			"p.js": 'import "./common"; export default 1;',
			"q.js": 'import "./common"; export default 2;',
			"common.js": "export default 3;"
		});
		expect(compilation.errors).toHaveLength(0);
		expect(
			chunkModuleNames(compilation, compilation.namedChunks.get("p"))
		).toEqual(["common.js", "p.js"]);
		expect(
			chunkModuleNames(compilation, compilation.namedChunks.get("q"))
		).toEqual(["common.js", "q.js"]);
	});

	it("handles circular dependencies without looping", async () => {
		const compilation = await build({
			"index.js": 'import "./a";',
			"a.js": 'import "./b"; export default 1;',
			"b.js": 'import "./a"; export default 2;'
		});
		expect(compilation.errors).toHaveLength(0);
		const chunk = Array.from(compilation.chunks)[0];
		expect(chunkModuleNames(compilation, chunk)).toEqual([
			"a.js",
			"b.js",
			"index.js"
		]);
	});

	it("does not include modules from inactive (dead) connections", async () => {
		const compilation = await build({
			"index.js": 'if (false) { require("./dead"); } require("./alive");',
			"dead.js": "module.exports = 1;",
			"alive.js": "module.exports = 2;"
		});
		expect(compilation.errors).toHaveLength(0);
		const chunk = Array.from(compilation.chunks)[0];
		const names = chunkModuleNames(compilation, chunk);
		expect(names).toContain("alive.js");
		expect(names).not.toContain("dead.js");
	});

	it("assigns pre-order indices in the order of imports", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; import "./b"; import "./c";',
			"a.js": "export default 1;",
			"b.js": "export default 2;",
			"c.js": "export default 3;"
		});
		const mg = compilation.moduleGraph;
		const idx = mg.getPreOrderIndex(findModule(compilation, "index.js"));
		const a = mg.getPreOrderIndex(findModule(compilation, "a.js"));
		const b = mg.getPreOrderIndex(findModule(compilation, "b.js"));
		const c = mg.getPreOrderIndex(findModule(compilation, "c.js"));
		expect(idx).toBeLessThan(a);
		expect(a).toBeLessThan(b);
		expect(b).toBeLessThan(c);
		const pa = mg.getPostOrderIndex(findModule(compilation, "a.js"));
		const pi = mg.getPostOrderIndex(findModule(compilation, "index.js"));
		expect(pa).toBeLessThan(pi);
	});

	it("assigns async chunk groups as children of the parent group", async () => {
		const compilation = await build({
			"index.js": 'import(/* webpackChunkName: "async" */ "./async");',
			"async.js": "export default 1;"
		});
		const main = compilation.namedChunks.get("main");
		const async = compilation.namedChunks.get("async");
		const [entryGroup] = Array.from(main.groupsIterable);
		const [asyncGroup] = Array.from(async.groupsIterable);
		expect(Array.from(entryGroup.childrenIterable)).toContain(asyncGroup);
		expect(Array.from(asyncGroup.parentsIterable)).toContain(entryGroup);
	});
});
