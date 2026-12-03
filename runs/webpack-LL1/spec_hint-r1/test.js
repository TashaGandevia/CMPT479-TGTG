"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

jest.setTimeout(60000);

const createProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL1-"));
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const build = (files, entry = { main: "./main.js" }) => {
	const dir = createProject(files);
	return new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "development",
			devtool: false,
			target: "node",
			context: dir,
			entry,
			output: { path: path.join(dir, "dist") },
			optimization: {
				splitChunks: false,
				concatenateModules: false,
				usedExports: false,
				sideEffects: false,
				minimize: false
			},
			infrastructureLogging: { level: "none" }
		});
		compiler.run((err, stats) => {
			compiler.close((err2) => {
				const cleanup = () => {
					try {
						fs.rmSync(dir, { recursive: true, force: true });
					} catch (_err) {
						// ignore
					}
				};
				if (err || err2) {
					cleanup();
					return reject(err || err2);
				}
				resolve({ stats, compilation: stats.compilation, dir, cleanup });
			});
		});
	});
};

const chunkModuleNames = (compilation, chunk) =>
	Array.from(compilation.chunkGraph.getChunkModules(chunk))
		.map((m) => (m.resource ? path.basename(m.resource) : null))
		.filter(Boolean)
		.sort();

const findModule = (compilation, name) => {
	for (const m of compilation.modules) {
		if (m.resource && path.basename(m.resource) === name) return m;
	}
	return undefined;
};

describe("buildChunkGraph processBlock (via webpack)", () => {
	it("adds all statically referenced modules to the entry chunk", async () => {
		const { compilation, stats, cleanup } = await build({
			"main.js": 'require("./a"); require("./b");',
			"a.js": 'require("./c"); module.exports = 1;',
			"b.js": "module.exports = 2;",
			"c.js": "module.exports = 3;"
		});
		try {
			expect(stats.hasErrors()).toBe(false);
			const main = compilation.namedChunks.get("main");
			expect(chunkModuleNames(compilation, main)).toEqual([
				"a.js",
				"b.js",
				"c.js",
				"main.js"
			]);
		} finally {
			cleanup();
		}
	});

	it("puts modules of async blocks into a separate chunk", async () => {
		const { compilation, stats, cleanup } = await build({
			"main.js":
				'require("./a"); import(/* webpackChunkName: "async" */ "./async");',
			"a.js": "module.exports = 1;",
			"async.js": 'require("./own"); module.exports = 2;',
			"own.js": "module.exports = 3;"
		});
		try {
			expect(stats.hasErrors()).toBe(false);
			const main = compilation.namedChunks.get("main");
			const async = compilation.namedChunks.get("async");
			expect(async).toBeDefined();
			expect(chunkModuleNames(compilation, main)).toEqual(["a.js", "main.js"]);
			expect(chunkModuleNames(compilation, async)).toEqual([
				"async.js",
				"own.js"
			]);
		} finally {
			cleanup();
		}
	});

	it("skips modules that are already available in parent chunks", async () => {
		const { compilation, stats, cleanup } = await build({
			"main.js":
				'require("./shared"); import(/* webpackChunkName: "async" */ "./async");',
			"shared.js": "module.exports = 1;",
			"async.js": 'require("./shared"); require("./own"); module.exports = 2;',
			"own.js": "module.exports = 3;"
		});
		try {
			expect(stats.hasErrors()).toBe(false);
			const main = compilation.namedChunks.get("main");
			const async = compilation.namedChunks.get("async");
			expect(chunkModuleNames(compilation, main)).toEqual([
				"main.js",
				"shared.js"
			]);
			expect(chunkModuleNames(compilation, async)).toEqual([
				"async.js",
				"own.js"
			]);
		} finally {
			cleanup();
		}
	});

	it("includes a shared module in each sibling chunk when no parent provides it", async () => {
		const { compilation, stats, cleanup } = await build({
			"main.js":
				'import(/* webpackChunkName: "a" */ "./a"); import(/* webpackChunkName: "b" */ "./b");',
			"a.js": 'require("./shared"); module.exports = 1;',
			"b.js": 'require("./shared"); module.exports = 2;',
			"shared.js": "module.exports = 3;"
		});
		try {
			expect(stats.hasErrors()).toBe(false);
			expect(chunkModuleNames(compilation, compilation.namedChunks.get("a")))
				.toEqual(["a.js", "shared.js"]);
			expect(chunkModuleNames(compilation, compilation.namedChunks.get("b")))
				.toEqual(["b.js", "shared.js"]);
		} finally {
			cleanup();
		}
	});

	it("traverses nested async blocks inside non-entry modules", async () => {
		const { compilation, stats, cleanup } = await build({
			"main.js": 'require("./a");',
			"a.js": 'import(/* webpackChunkName: "b" */ "./b"); module.exports = 1;',
			"b.js": 'import(/* webpackChunkName: "c" */ "./c"); module.exports = 2;',
			"c.js": "module.exports = 3;"
		});
		try {
			expect(stats.hasErrors()).toBe(false);
			const main = compilation.namedChunks.get("main");
			const b = compilation.namedChunks.get("b");
			const c = compilation.namedChunks.get("c");
			expect(chunkModuleNames(compilation, main)).toEqual(["a.js", "main.js"]);
			expect(chunkModuleNames(compilation, b)).toEqual(["b.js"]);
			expect(chunkModuleNames(compilation, c)).toEqual(["c.js"]);

			const [bGroup] = b.groupsIterable;
			const [mainGroup] = main.groupsIterable;
			expect(bGroup.parentsIterable).toBeDefined();
			expect(Array.from(bGroup.parentsIterable)).toContain(mainGroup);
		} finally {
			cleanup();
		}
	});

	it("handles circular dependencies and adds each module once", async () => {
		const { compilation, stats, cleanup } = await build({
			"main.js": 'require("./a"); require("./a");',
			"a.js": 'exports.x = 1; require("./b");',
			"b.js": 'require("./a"); exports.y = 2;'
		});
		try {
			expect(stats.hasErrors()).toBe(false);
			const main = compilation.namedChunks.get("main");
			expect(chunkModuleNames(compilation, main)).toEqual([
				"a.js",
				"b.js",
				"main.js"
			]);
		} finally {
			cleanup();
		}
	});

	it("assigns pre-order indices following the dependency order", async () => {
		const { compilation, stats, cleanup } = await build({
			"main.js": 'require("./b"); require("./c"); require("./d");',
			"b.js": "module.exports = 1;",
			"c.js": "module.exports = 2;",
			"d.js": "module.exports = 3;"
		});
		try {
			expect(stats.hasErrors()).toBe(false);
			const mg = compilation.moduleGraph;
			const b = mg.getPreOrderIndex(findModule(compilation, "b.js"));
			const c = mg.getPreOrderIndex(findModule(compilation, "c.js"));
			const d = mg.getPreOrderIndex(findModule(compilation, "d.js"));
			expect(b).toBeLessThan(c);
			expect(c).toBeLessThan(d);
		} finally {
			cleanup();
		}
	});

	it("does not include modules from dependencies removed as dead code", async () => {
		const { compilation, stats, cleanup } = await build({
			"main.js": 'if (false) { require("./never"); } require("./always");',
			"never.js": "module.exports = 1;",
			"always.js": "module.exports = 2;"
		});
		try {
			expect(stats.hasErrors()).toBe(false);
			const main = compilation.namedChunks.get("main");
			expect(chunkModuleNames(compilation, main)).toEqual([
				"always.js",
				"main.js"
			]);
		} finally {
			cleanup();
		}
	});

	it("builds separate chunk graphs for multiple entries", async () => {
		const { compilation, stats, cleanup } = await build(
			{
				"one.js": 'require("./shared"); require("./only1");',
				"two.js": 'require("./shared");',
				"shared.js": "module.exports = 1;",
				"only1.js": "module.exports = 2;"
			},
			{ one: "./one.js", two: "./two.js" }
		);
		try {
			expect(stats.hasErrors()).toBe(false);
			expect(
				chunkModuleNames(compilation, compilation.namedChunks.get("one"))
			).toEqual(["one.js", "only1.js", "shared.js"]);
			expect(
				chunkModuleNames(compilation, compilation.namedChunks.get("two"))
			).toEqual(["shared.js", "two.js"]);
		} finally {
			cleanup();
		}
	});
});
