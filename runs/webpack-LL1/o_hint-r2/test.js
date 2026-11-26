const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const tmpRoots = [];

/**
 * Create a temp project with the given files and run webpack on it.
 * @param {Record<string, string>} files files relative to project root
 * @param {object=} extraConfig extra webpack config
 * @returns {Promise<import("../lib/Compilation")>} compilation
 */
const build = (files, extraConfig = {}) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL1-"));
	tmpRoots.push(dir);
	for (const [name, content] of Object.entries(files)) {
		const full = path.join(dir, name);
		fs.mkdirSync(path.dirname(full), { recursive: true });
		fs.writeFileSync(full, content);
	}
	return new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "development",
			devtool: false,
			target: "node",
			context: dir,
			entry: path.join(dir, "index.js"),
			output: { path: path.join(dir, "dist") },
			...extraConfig
		});
		compiler.run((err, stats) => {
			if (err) {
				return compiler.close(() => reject(err));
			}
			if (stats.hasErrors()) {
				const msg = stats.toString({ all: false, errors: true });
				return compiler.close(() => reject(new Error(msg)));
			}
			const compilation = stats.compilation;
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(compilation);
			});
		});
	});
};

const namesOfChunk = (compilation, chunk) => {
	const names = [];
	for (const m of compilation.chunkGraph.getChunkModulesIterable(chunk)) {
		if (m.resource) names.push(path.basename(m.resource));
	}
	return names.sort();
};

const entryChunk = (compilation) =>
	compilation.entrypoints.get("main").getEntrypointChunk();

afterAll(() => {
	for (const dir of tmpRoots) {
		try {
			fs.rmSync(dir, { recursive: true, force: true });
		} catch (_err) {
			// ignore
		}
	}
});

describe("processBlock (via buildChunkGraph)", () => {
	it("adds all synchronously referenced modules to the entry chunk", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; import "./b";',
			"a.js": 'import "./c"; export default 1;',
			"b.js": "export default 2;",
			"c.js": "export default 3;"
		});
		expect(namesOfChunk(compilation, entryChunk(compilation))).toEqual([
			"a.js",
			"b.js",
			"c.js",
			"index.js"
		]);
		expect(compilation.chunks.size).toBe(1);
	});

	it("creates a separate chunk for async blocks and keeps their modules out of the parent", async () => {
		const compilation = await build({
			"index.js": 'import("./async" /* webpackChunkName: "async" */);',
			"async.js": 'import "./dep"; export default 1;',
			"dep.js": "export default 2;"
		});
		expect(namesOfChunk(compilation, entryChunk(compilation))).toEqual([
			"index.js"
		]);
		const asyncChunk = compilation.namedChunks.get("async");
		expect(asyncChunk).toBeDefined();
		expect(namesOfChunk(compilation, asyncChunk)).toEqual([
			"async.js",
			"dep.js"
		]);
	});

	it("skips modules already available from parent chunks", async () => {
		const compilation = await build({
			"index.js":
				'import "./shared"; import("./async" /* webpackChunkName: "async" */);',
			"async.js": 'import "./shared"; import "./own"; export default 1;',
			"shared.js": "export default 1;",
			"own.js": "export default 2;"
		});
		expect(namesOfChunk(compilation, entryChunk(compilation))).toEqual([
			"index.js",
			"shared.js"
		]);
		const asyncChunk = compilation.namedChunks.get("async");
		expect(namesOfChunk(compilation, asyncChunk)).toEqual([
			"async.js",
			"own.js"
		]);
	});

	it("includes a shared module in the async chunk when the parent does not have it", async () => {
		const compilation = await build({
			"index.js": 'import("./async" /* webpackChunkName: "async" */);',
			"async.js": 'import "./shared"; export default 1;',
			"shared.js": "export default 1;"
		});
		const asyncChunk = compilation.namedChunks.get("async");
		expect(namesOfChunk(compilation, asyncChunk)).toEqual([
			"async.js",
			"shared.js"
		]);
		expect(namesOfChunk(compilation, entryChunk(compilation))).toEqual([
			"index.js"
		]);
	});

	it("handles several nested async blocks inside one module", async () => {
		const compilation = await build({
			"index.js": `
				import("./x" /* webpackChunkName: "x" */);
				import("./y" /* webpackChunkName: "y" */);
			`,
			"x.js": 'import("./z" /* webpackChunkName: "z" */); export default 1;',
			"y.js": "export default 2;",
			"z.js": "export default 3;"
		});
		expect(namesOfChunk(compilation, compilation.namedChunks.get("x"))).toEqual(
			["x.js"]
		);
		expect(namesOfChunk(compilation, compilation.namedChunks.get("y"))).toEqual(
			["y.js"]
		);
		expect(namesOfChunk(compilation, compilation.namedChunks.get("z"))).toEqual(
			["z.js"]
		);
		const entryGroup = compilation.entrypoints.get("main");
		expect(entryGroup.getChildren().length).toBe(2);
	});

	it("handles circular dependencies without duplicating modules", async () => {
		const compilation = await build({
			"index.js": 'import "./a";',
			"a.js": 'import "./b"; export const a = 1;',
			"b.js": 'import "./a"; export const b = 2;'
		});
		expect(namesOfChunk(compilation, entryChunk(compilation))).toEqual([
			"a.js",
			"b.js",
			"index.js"
		]);
	});

	it("does not add modules that are only reachable through inactive connections", async () => {
		const compilation = await build(
			{
				"index.js": 'import { a } from "./barrel"; console.log(a);',
				"barrel.js": 'export { a } from "./a"; export { b } from "./b";',
				"a.js": "export const a = 1;",
				"b.js": "export const b = 2;"
			},
			{
				mode: "production",
				optimization: {
					minimize: false,
					concatenateModules: false,
					sideEffects: true,
					usedExports: true
				},
				module: {
					rules: [{ test: /barrel\.js$/, sideEffects: false }]
				}
			}
		);
		const names = namesOfChunk(compilation, entryChunk(compilation));
		expect(names).toContain("a.js");
		expect(names).toContain("index.js");
		expect(names).not.toContain("b.js");
	});

	it("registers every reachable module in the chunk graph exactly once", async () => {
		const compilation = await build({
			"index.js": 'import "./a"; import "./a"; import("./a");',
			"a.js": "export default 1;"
		});
		const entry = entryChunk(compilation);
		const names = namesOfChunk(compilation, entry);
		expect(names.filter((n) => n === "a.js")).toHaveLength(1);
		// module is already in the entry chunk so import() adds no extra chunk modules
		for (const chunk of compilation.chunks) {
			if (chunk !== entry) {
				expect(namesOfChunk(compilation, chunk)).not.toContain("a.js");
			}
		}
	});
});
