const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const createFixture = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL1-"));
	for (const [name, content] of Object.entries(files)) {
		const file = path.join(dir, name);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, content);
	}
	return dir;
};

const build = (dir, extra = {}) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			devtool: false,
			context: dir,
			entry: { main: "./index.js" },
			target: "web",
			output: { path: path.join(dir, "dist") },
			optimization: { concatenateModules: false },
			...extra
		});
		compiler.run((err, stats) => {
			if (err) return reject(err);
			const compilation = stats.compilation;
			const errors = stats.hasErrors() ? stats.toJson().errors : [];
			compiler.close((err2) => {
				if (err2) return reject(err2);
				if (errors.length > 0) {
					return reject(new Error(JSON.stringify(errors)));
				}
				resolve(compilation);
			});
		});
	});

const names = (compilation, chunk) =>
	Array.from(compilation.chunkGraph.getChunkModules(chunk))
		.filter((m) => m.resource)
		.map((m) => path.basename(m.resource))
		.sort();

const entryChunk = (compilation) =>
	compilation.entrypoints.get("main").getEntrypointChunk();

const asyncChunks = (compilation) => {
	const entry = entryChunk(compilation);
	return Array.from(compilation.chunks).filter((c) => c !== entry);
};

describe("buildChunkGraph processBlock", () => {
	const dirs = [];
	const fixture = (files) => {
		const dir = createFixture(files);
		dirs.push(dir);
		return dir;
	};

	afterAll(() => {
		for (const dir of dirs) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	it("adds statically referenced modules to the same chunk", async () => {
		const dir = fixture({
			"index.js": "import './a'; export default 1;",
			"a.js": "import './b'; export default 'a';",
			"b.js": "export default 'b';"
		});
		const compilation = await build(dir);
		expect(compilation.chunks.size).toBe(1);
		expect(names(compilation, entryChunk(compilation))).toEqual([
			"a.js",
			"b.js",
			"index.js"
		]);
	});

	it("handles circular dependencies", async () => {
		const dir = fixture({
			"index.js": "import './a';",
			"a.js": "import './b'; export const a = 1;",
			"b.js": "import './a'; export const b = 2;"
		});
		const compilation = await build(dir);
		expect(compilation.chunks.size).toBe(1);
		expect(names(compilation, entryChunk(compilation))).toEqual([
			"a.js",
			"b.js",
			"index.js"
		]);
	});

	it("creates a separate chunk for dynamic import blocks", async () => {
		const dir = fixture({
			"index.js": "import('./async');",
			"async.js": "import './dep'; export default 1;",
			"dep.js": "export default 2;"
		});
		const compilation = await build(dir);
		expect(names(compilation, entryChunk(compilation))).toEqual(["index.js"]);
		const chunks = asyncChunks(compilation);
		expect(chunks).toHaveLength(1);
		expect(names(compilation, chunks[0])).toEqual(["async.js", "dep.js"]);
	});

	it("traverses nested async blocks", async () => {
		const dir = fixture({
			"index.js": "import('./a');",
			"a.js": "import('./b'); export default 1;",
			"b.js": "export default 2;"
		});
		const compilation = await build(dir);
		expect(compilation.chunks.size).toBe(3);
		const all = asyncChunks(compilation).map((c) => names(compilation, c));
		expect(all).toContainEqual(["a.js"]);
		expect(all).toContainEqual(["b.js"]);
	});

	it("skips modules already available in parent chunks", async () => {
		const dir = fixture({
			"index.js": "import './shared'; import('./async');",
			"async.js": "import './shared'; export default 1;",
			"shared.js": "export default 'shared';"
		});
		const compilation = await build(dir);
		expect(names(compilation, entryChunk(compilation))).toEqual([
			"index.js",
			"shared.js"
		]);
		const chunks = asyncChunks(compilation);
		expect(chunks).toHaveLength(1);
		expect(names(compilation, chunks[0])).toEqual(["async.js"]);
	});

	it("puts the same module into a chunk only once when referenced twice", async () => {
		const dir = fixture({
			"index.js": "import './a'; import './b';",
			"a.js": "import './c'; export default 1;",
			"b.js": "import './c'; export default 2;",
			"c.js": "export default 3;"
		});
		const compilation = await build(dir);
		expect(compilation.chunks.size).toBe(1);
		expect(names(compilation, entryChunk(compilation))).toEqual([
			"a.js",
			"b.js",
			"c.js",
			"index.js"
		]);
	});

	it("skips inactive connections (side-effect-free re-exports)", async () => {
		const dir = fixture({
			"package.json": JSON.stringify({ name: "fixture", sideEffects: false }),
			"index.js": "import { a } from './lib'; console.log(a);",
			"lib/index.js": "export { a } from './a'; export { b } from './b';",
			"lib/a.js": "export const a = 1;",
			"lib/b.js": "export const b = 2;"
		});
		const compilation = await build(dir, {
			optimization: {
				concatenateModules: false,
				sideEffects: true
			}
		});
		const list = names(compilation, entryChunk(compilation));
		expect(list).toContain("a.js");
		expect(list).toContain("index.js");
		expect(list).not.toContain("b.js");
	});
});
