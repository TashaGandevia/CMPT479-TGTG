const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const tmpDirs = [];

const createFixture = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL2-"));
	tmpDirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const build = (dir, entry) =>
	new Promise((resolve, reject) => {
		const compiler = webpack(
			{
				context: dir,
				entry,
				mode: "none",
				devtool: false,
				target: "node",
				cache: false,
				output: { path: path.join(dir, "dist") }
			},
			(err, stats) => {
				if (err) return reject(err);
				if (stats.hasErrors()) {
					return reject(new Error(stats.toString({ all: false, errors: true })));
				}
				resolve(stats.compilation);
			}
		);
		if (!compiler) reject(new Error("no compiler"));
	});

const findModule = (compilation, name) =>
	[...compilation.modules].find(
		(m) => m.resource && path.basename(m.resource) === name
	);

afterAll(() => {
	for (const dir of tmpDirs) {
		try {
			fs.rmSync(dir, { recursive: true, force: true });
		} catch (_err) {
			// ignore
		}
	}
});

describe("buildChunkGraph processQueue", () => {
	it("assigns pre-order and post-order indices in dependency order", async () => {
		const dir = createFixture({
			"index.js": 'import "./a.js";\nimport "./b.js";\n',
			"a.js": 'import "./c.js";\nexport default 1;\n',
			"b.js": "export default 2;\n",
			"c.js": "export default 3;\n"
		});
		const compilation = await build(dir, "./index.js");
		const { moduleGraph } = compilation;
		const idx = findModule(compilation, "index.js");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		const c = findModule(compilation, "c.js");

		expect(moduleGraph.getPreOrderIndex(idx)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPreOrderIndex(c)).toBe(2);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(3);

		expect(moduleGraph.getPostOrderIndex(c)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPostOrderIndex(b)).toBe(2);
		expect(moduleGraph.getPostOrderIndex(idx)).toBe(3);

		const entrypoint = compilation.entrypoints.get("main");
		expect(entrypoint.getModulePreOrderIndex(idx)).toBe(0);
		expect(entrypoint.getModulePreOrderIndex(a)).toBe(1);
		expect(entrypoint.getModulePreOrderIndex(c)).toBe(2);
		expect(entrypoint.getModulePreOrderIndex(b)).toBe(3);
		expect(entrypoint.getModulePostOrderIndex(c)).toBe(0);
		expect(entrypoint.getModulePostOrderIndex(a)).toBe(1);
		expect(entrypoint.getModulePostOrderIndex(b)).toBe(2);
		expect(entrypoint.getModulePostOrderIndex(idx)).toBe(3);
	});

	it("connects modules to the chunk and the entry module to the entrypoint", async () => {
		const dir = createFixture({
			"index.js": 'import "./a.js";\n',
			"a.js": "export default 1;\n"
		});
		const compilation = await build(dir, "./index.js");
		const { chunkGraph } = compilation;
		const idx = findModule(compilation, "index.js");
		const a = findModule(compilation, "a.js");
		const entrypoint = compilation.entrypoints.get("main");
		const chunk = entrypoint.getEntrypointChunk();

		expect(chunkGraph.isModuleInChunk(idx, chunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(a, chunk)).toBe(true);
		expect(chunkGraph.isEntryModule(idx)).toBe(true);
		expect(chunkGraph.isEntryModule(a)).toBe(false);
		expect(chunkGraph.getNumberOfEntryModules(chunk)).toBe(1);
		expect(chunkGraph.getChunkEntryModulesIterable(chunk)).toBeDefined();
		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(2);
	});

	it("processes a shared module only once (diamond dependencies)", async () => {
		const dir = createFixture({
			"index.js": 'import "./a.js";\nimport "./b.js";\n',
			"a.js": 'import "./shared.js";\n',
			"b.js": 'import "./shared.js";\n',
			"shared.js": "export default 1;\n"
		});
		const compilation = await build(dir, "./index.js");
		const { moduleGraph, chunkGraph } = compilation;
		const idx = findModule(compilation, "index.js");
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		const shared = findModule(compilation, "shared.js");
		const chunk = compilation.entrypoints.get("main").getEntrypointChunk();

		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(4);
		expect(moduleGraph.getPreOrderIndex(idx)).toBe(0);
		expect(moduleGraph.getPreOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPreOrderIndex(shared)).toBe(2);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(3);
		expect(moduleGraph.getPostOrderIndex(shared)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPostOrderIndex(b)).toBe(2);
		expect(moduleGraph.getPostOrderIndex(idx)).toBe(3);
	});

	it("puts async modules in a separate chunk and skips modules already in the parent chunk", async () => {
		const dir = createFixture({
			"index.js":
				'import "./shared.js";\nimport("./async.js");\n',
			"async.js": 'import "./shared.js";\nimport "./only-async.js";\n',
			"shared.js": "export default 1;\n",
			"only-async.js": "export default 2;\n"
		});
		const compilation = await build(dir, "./index.js");
		const { chunkGraph } = compilation;
		const idx = findModule(compilation, "index.js");
		const shared = findModule(compilation, "shared.js");
		const asyncMod = findModule(compilation, "async.js");
		const onlyAsync = findModule(compilation, "only-async.js");

		expect(compilation.chunks.size).toBe(2);
		const mainChunk = compilation.entrypoints.get("main").getEntrypointChunk();
		const asyncChunk = [...compilation.chunks].find((c) => c !== mainChunk);

		expect(chunkGraph.isModuleInChunk(idx, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(shared, mainChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(asyncMod, mainChunk)).toBe(false);

		expect(chunkGraph.isModuleInChunk(asyncMod, asyncChunk)).toBe(true);
		expect(chunkGraph.isModuleInChunk(onlyAsync, asyncChunk)).toBe(true);
		// already available from the parent chunk
		expect(chunkGraph.isModuleInChunk(shared, asyncChunk)).toBe(false);
		expect(chunkGraph.isEntryModule(asyncMod)).toBe(false);
	});

	it("keeps independent indices per chunk group but sets module graph indices once", async () => {
		const dir = createFixture({
			"e1.js": 'import "./shared.js";\n',
			"e2.js": 'import "./other.js";\nimport "./shared.js";\n',
			"shared.js": "export default 1;\n",
			"other.js": "export default 2;\n"
		});
		const compilation = await build(dir, { e1: "./e1.js", e2: "./e2.js" });
		const { moduleGraph, chunkGraph } = compilation;
		const e1 = compilation.entrypoints.get("e1");
		const e2 = compilation.entrypoints.get("e2");
		const shared = findModule(compilation, "shared.js");
		const other = findModule(compilation, "other.js");
		const e1Mod = findModule(compilation, "e1.js");
		const e2Mod = findModule(compilation, "e2.js");

		expect(chunkGraph.isEntryModule(e1Mod)).toBe(true);
		expect(chunkGraph.isEntryModule(e2Mod)).toBe(true);
		expect(chunkGraph.isModuleInChunk(shared, e1.getEntrypointChunk())).toBe(
			true
		);
		expect(chunkGraph.isModuleInChunk(shared, e2.getEntrypointChunk())).toBe(
			true
		);
		expect(chunkGraph.isModuleInChunk(other, e1.getEntrypointChunk())).toBe(
			false
		);

		expect(e1.getModulePreOrderIndex(e1Mod)).toBe(0);
		expect(e1.getModulePreOrderIndex(shared)).toBe(1);
		expect(e2.getModulePreOrderIndex(e2Mod)).toBe(0);
		expect(e2.getModulePreOrderIndex(other)).toBe(1);
		expect(e2.getModulePreOrderIndex(shared)).toBe(2);
		expect(e1.getModulePostOrderIndex(shared)).toBe(0);
		expect(e2.getModulePostOrderIndex(other)).toBe(0);
		expect(e2.getModulePostOrderIndex(shared)).toBe(1);

		// module graph indices are unique across all modules
		const pre = [e1Mod, e2Mod, shared, other].map((m) =>
			moduleGraph.getPreOrderIndex(m)
		);
		const post = [e1Mod, e2Mod, shared, other].map((m) =>
			moduleGraph.getPostOrderIndex(m)
		);
		expect(new Set(pre).size).toBe(4);
		expect(new Set(post).size).toBe(4);
		expect(Math.min(...pre)).toBe(0);
		expect(Math.max(...pre)).toBe(3);
		expect(Math.min(...post)).toBe(0);
		expect(Math.max(...post)).toBe(3);
	});

	it("handles circular dependencies without looping forever", async () => {
		const dir = createFixture({
			"index.js": 'import "./a.js";\n',
			"a.js": 'import "./b.js";\nexport default 1;\n',
			"b.js": 'import "./a.js";\nexport default 2;\n'
		});
		const compilation = await build(dir, "./index.js");
		const { moduleGraph, chunkGraph } = compilation;
		const a = findModule(compilation, "a.js");
		const b = findModule(compilation, "b.js");
		const chunk = compilation.entrypoints.get("main").getEntrypointChunk();

		expect(chunkGraph.getNumberOfChunkModules(chunk)).toBe(3);
		expect(moduleGraph.getPreOrderIndex(a)).toBe(1);
		expect(moduleGraph.getPreOrderIndex(b)).toBe(2);
		expect(moduleGraph.getPostOrderIndex(b)).toBe(0);
		expect(moduleGraph.getPostOrderIndex(a)).toBe(1);
	});
});
