const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

describe("buildChunkGraph processBlock (via webpack)", () => {
	let root;
	let counter = 0;

	beforeAll(() => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL1-"));
	});

	afterAll(() => {
		try {
			fs.rmSync(root, { recursive: true, force: true });
		} catch (_err) {
			// ignore
		}
	});

	const compile = (files, extraConfig = {}) => {
		const dir = path.join(root, `case${counter++}`);
		fs.mkdirSync(dir, { recursive: true });
		for (const [name, content] of Object.entries(files)) {
			const file = path.join(dir, name);
			fs.mkdirSync(path.dirname(file), { recursive: true });
			fs.writeFileSync(file, content);
		}
		const config = {
			mode: "development",
			devtool: false,
			context: dir,
			entry: "./index.js",
			output: { path: path.join(dir, "dist") },
			optimization: {
				concatenateModules: false,
				minimize: false
			},
			...extraConfig
		};
		return new Promise((resolve, reject) => {
			webpack(config, (err, stats) => {
				if (err) return reject(err);
				if (stats.hasErrors()) {
					return reject(
						new Error(
							stats.toString({ all: false, errors: true, errorDetails: true })
						)
					);
				}
				resolve(stats.compilation);
			});
		});
	};

	const chunkModuleNames = (compilation, chunk) =>
		Array.from(compilation.chunkGraph.getChunkModules(chunk))
			.map((m) => (m.resource ? path.basename(m.resource) : null))
			.filter(Boolean)
			.sort();

	const allModuleNames = (compilation) => {
		const names = new Set();
		for (const chunk of compilation.chunks) {
			for (const n of chunkModuleNames(compilation, chunk)) names.add(n);
		}
		return names;
	};

	it("puts all statically referenced modules into the entry chunk", async () => {
		const compilation = await compile({
			"index.js": 'import "./a"; import "./b"; console.log("index");',
			"a.js": 'import "./c"; console.log("a");',
			"b.js": 'console.log("b");',
			"c.js": 'console.log("c");'
		});
		expect(compilation.chunks.size).toBe(1);
		const main = compilation.namedChunks.get("main");
		expect(chunkModuleNames(compilation, main)).toEqual([
			"a.js",
			"b.js",
			"c.js",
			"index.js"
		]);
	});

	it("traverses nested blocks and creates separate chunks for async imports", async () => {
		const compilation = await compile({
			"index.js":
				'import(/* webpackChunkName: "async" */ "./async"); console.log("index");',
			"async.js": 'import "./dep"; export default 1;',
			"dep.js": 'console.log("dep");'
		});
		const main = compilation.namedChunks.get("main");
		const async = compilation.namedChunks.get("async");
		expect(main).toBeDefined();
		expect(async).toBeDefined();
		expect(chunkModuleNames(compilation, main)).toEqual(["index.js"]);
		expect(chunkModuleNames(compilation, async)).toEqual([
			"async.js",
			"dep.js"
		]);
	});

	it("skips modules already available from parent chunks in child chunks", async () => {
		const compilation = await compile({
			"index.js":
				'import "./a"; import(/* webpackChunkName: "async" */ "./c"); console.log("index");',
			"a.js": 'console.log("a");',
			"b.js": 'console.log("b");',
			"c.js": 'import "./a"; import "./b"; export default 1;'
		});
		const main = compilation.namedChunks.get("main");
		const async = compilation.namedChunks.get("async");
		expect(chunkModuleNames(compilation, main)).toEqual(["a.js", "index.js"]);
		expect(chunkModuleNames(compilation, async)).toEqual(["b.js", "c.js"]);
	});

	it("handles circular dependencies without duplicating modules", async () => {
		const compilation = await compile({
			"index.js": 'import "./a"; console.log("index");',
			"a.js": 'import "./b"; export const a = 1; console.log("a");',
			"b.js": 'import "./a"; export const b = 2; console.log("b");'
		});
		expect(compilation.chunks.size).toBe(1);
		const main = compilation.namedChunks.get("main");
		expect(chunkModuleNames(compilation, main)).toEqual([
			"a.js",
			"b.js",
			"index.js"
		]);
	});

	it("handles several async blocks in the same module", async () => {
		const compilation = await compile({
			"index.js": `
				import(/* webpackChunkName: "one" */ "./one");
				import(/* webpackChunkName: "two" */ "./two");
				console.log("index");
			`,
			"one.js": 'import "./shared"; export default 1;',
			"two.js": 'import "./shared"; export default 2;',
			"shared.js": 'console.log("shared");'
		});
		const one = compilation.namedChunks.get("one");
		const two = compilation.namedChunks.get("two");
		expect(chunkModuleNames(compilation, one)).toContain("one.js");
		expect(chunkModuleNames(compilation, two)).toContain("two.js");
		expect(chunkModuleNames(compilation, compilation.namedChunks.get("main"))).toEqual(
			["index.js"]
		);
		// shared is reachable from both async chunks
		expect(allModuleNames(compilation).has("shared.js")).toBe(true);
	});

	it("handles nested async blocks (async inside async)", async () => {
		const compilation = await compile({
			"index.js": 'import(/* webpackChunkName: "first" */ "./first");',
			"first.js":
				'import(/* webpackChunkName: "second" */ "./second"); export default 1;',
			"second.js": "export default 2;"
		});
		expect(
			chunkModuleNames(compilation, compilation.namedChunks.get("first"))
		).toEqual(["first.js"]);
		expect(
			chunkModuleNames(compilation, compilation.namedChunks.get("second"))
		).toEqual(["second.js"]);
	});

	it("skips inactive connections (unused re-exports of side-effect-free modules)", async () => {
		const compilation = await compile(
			{
				"index.js": 'import { a } from "./lib/barrel"; console.log(a);',
				"lib/package.json": JSON.stringify({ sideEffects: false }),
				"lib/barrel.js":
					'export { a } from "./a"; export { b } from "./b";',
				"lib/a.js": "export const a = 1;",
				"lib/b.js": "export const b = 2;"
			},
			{
				mode: "production",
				optimization: {
					concatenateModules: false,
					minimize: false,
					sideEffects: true,
					usedExports: true
				}
			}
		);
		const names = allModuleNames(compilation);
		expect(names.has("index.js")).toBe(true);
		expect(names.has("a.js")).toBe(true);
		expect(names.has("b.js")).toBe(false);
	});
});
