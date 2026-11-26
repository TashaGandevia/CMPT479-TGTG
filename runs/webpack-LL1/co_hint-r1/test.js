const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const tmpDirs = [];

const createFixture = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL1-"));
	tmpDirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		const file = path.join(dir, name);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, content);
	}
	return dir;
};

const run = (dir, extra = {}) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			devtool: false,
			context: dir,
			entry: "./index.js",
			output: { path: path.join(dir, "dist") },
			...extra
		});
		compiler.hooks.shouldEmit.tap("LL1Test", () => false);
		compiler.run((err, stats) => {
			if (err) return reject(err);
			const compilation = stats.compilation;
			const chunkGraph = compilation.chunkGraph;
			const chunks = {};
			for (const chunk of compilation.chunks) {
				const mods = [];
				for (const m of chunkGraph.getChunkModulesIterable(chunk)) {
					const resource = m.resource || (m.rootModule && m.rootModule.resource);
					if (resource) {
						mods.push(path.relative(dir, resource).replace(/\\/g, "/"));
					}
				}
				chunks[chunk.name || `id:${chunk.id}`] = mods.sort();
			}
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve({ stats, compilation, chunks });
			});
		});
	});

afterAll(() => {
	for (const dir of tmpDirs) {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

describe("processBlock (via buildChunkGraph)", () => {
	it("adds all synchronously referenced modules to the entry chunk", async () => {
		const dir = createFixture({
			"index.js": "require('./a'); module.exports = 1;",
			"a.js": "require('./b'); module.exports = 'a';",
			"b.js": "module.exports = 'b';"
		});
		const { chunks, stats } = await run(dir);
		expect(stats.hasErrors()).toBe(false);
		expect(chunks.main).toEqual(["a.js", "b.js", "index.js"]);
		expect(Object.keys(chunks)).toEqual(["main"]);
	});

	it("creates a separate chunk for an async block", async () => {
		const dir = createFixture({
			"index.js":
				"import(/* webpackChunkName: 'async' */ './async'); module.exports = 1;",
			"async.js": "require('./dep'); module.exports = 'async';",
			"dep.js": "module.exports = 'dep';"
		});
		const { chunks, stats } = await run(dir);
		expect(stats.hasErrors()).toBe(false);
		expect(chunks.main).toEqual(["index.js"]);
		expect(chunks.async).toEqual(["async.js", "dep.js"]);
	});

	it("handles nested async blocks", async () => {
		const dir = createFixture({
			"index.js":
				"import(/* webpackChunkName: 'one' */ './one'); module.exports = 1;",
			"one.js":
				"import(/* webpackChunkName: 'two' */ './two'); module.exports = 'one';",
			"two.js": "module.exports = 'two';"
		});
		const { chunks } = await run(dir);
		expect(chunks.main).toEqual(["index.js"]);
		expect(chunks.one).toEqual(["one.js"]);
		expect(chunks.two).toEqual(["two.js"]);
	});

	it("skips modules already available from parent chunks in async chunks", async () => {
		const dir = createFixture({
			"index.js":
				"require('./shared'); import(/* webpackChunkName: 'async' */ './async'); module.exports = 1;",
			"async.js": "require('./shared'); require('./own'); module.exports = 1;",
			"shared.js": "module.exports = 'shared';",
			"own.js": "module.exports = 'own';"
		});
		const { chunks } = await run(dir);
		expect(chunks.main).toEqual(["index.js", "shared.js"]);
		expect(chunks.async).toEqual(["async.js", "own.js"]);
	});

	it("includes a module in the async chunk when it is not in the parent", async () => {
		const dir = createFixture({
			"index.js":
				"import(/* webpackChunkName: 'async' */ './async'); module.exports = 1;",
			"async.js": "require('./shared'); module.exports = 1;",
			"shared.js": "module.exports = 'shared';"
		});
		const { chunks } = await run(dir);
		expect(chunks.main).toEqual(["index.js"]);
		expect(chunks.async).toEqual(["async.js", "shared.js"]);
	});

	it("handles circular dependencies without looping", async () => {
		const dir = createFixture({
			"index.js": "require('./a'); module.exports = 1;",
			"a.js": "require('./b'); module.exports = 'a';",
			"b.js": "require('./a'); module.exports = 'b';"
		});
		const { chunks, stats } = await run(dir);
		expect(stats.hasErrors()).toBe(false);
		expect(chunks.main).toEqual(["a.js", "b.js", "index.js"]);
	});

	it("does not duplicate a module referenced multiple times in a chunk", async () => {
		const dir = createFixture({
			"index.js": "require('./a'); require('./a'); require('./b'); module.exports = 1;",
			"a.js": "require('./b'); module.exports = 1;",
			"b.js": "module.exports = 1;"
		});
		const { compilation } = await run(dir);
		const chunk = [...compilation.chunks][0];
		const mods = [...compilation.chunkGraph.getChunkModulesIterable(chunk)];
		expect(new Set(mods).size).toBe(mods.length);
		expect(mods.length).toBe(3);
	});

	it("handles multiple async blocks in the same module", async () => {
		const dir = createFixture({
			"index.js":
				"import(/* webpackChunkName: 'x' */ './x'); import(/* webpackChunkName: 'y' */ './y'); module.exports = 1;",
			"x.js": "module.exports = 'x';",
			"y.js": "module.exports = 'y';"
		});
		const { chunks } = await run(dir);
		expect(chunks.main).toEqual(["index.js"]);
		expect(chunks.x).toEqual(["x.js"]);
		expect(chunks.y).toEqual(["y.js"]);
	});

	it("skips inactive connections (unused re-exports of side-effect free modules)", async () => {
		const dir = createFixture({
			"index.js": "import { a } from './lib'; console.log(a);",
			"lib/package.json": JSON.stringify({ sideEffects: false }),
			"lib/index.js": "export { a } from './a'; export { b } from './b';",
			"lib/a.js": "export const a = 'a';",
			"lib/b.js": "export const b = 'b';"
		});
		const { chunks, stats } = await run(dir, {
			mode: "production",
			optimization: { minimize: false, concatenateModules: false }
		});
		expect(stats.hasErrors()).toBe(false);
		const all = Object.values(chunks).flat();
		expect(all).toContain("lib/a.js");
		expect(all).not.toContain("lib/b.js");
	});

	it("builds chunk graph for multiple entry points with shared modules", async () => {
		const dir = createFixture({
			"e1.js": "require('./shared'); require('./one');",
			"e2.js": "require('./shared'); require('./two');",
			"shared.js": "module.exports = 's';",
			"one.js": "module.exports = 1;",
			"two.js": "module.exports = 2;"
		});
		const { chunks, stats } = await run(dir, {
			entry: { e1: "./e1.js", e2: "./e2.js" }
		});
		expect(stats.hasErrors()).toBe(false);
		expect(chunks.e1).toEqual(["e1.js", "one.js", "shared.js"]);
		expect(chunks.e2).toEqual(["e2.js", "shared.js", "two.js"]);
	});
});
