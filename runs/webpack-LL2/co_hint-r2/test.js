const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL2-"));
let counter = 0;

afterAll(() => {
	try {
		fs.rmSync(rootDir, { recursive: true, force: true });
	} catch (_err) {
		// ignore
	}
});

/**
 * @param {Record<string, string>} files files to write
 * @param {object=} extraOptions extra webpack options
 * @returns {Promise<import("../lib/Compilation")>} compilation
 */
const build = (files, extraOptions = {}) => {
	const dir = path.join(rootDir, `case${counter++}`);
	fs.mkdirSync(dir, { recursive: true });
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return new Promise((resolve, reject) => {
		const compiler = webpack({
			context: dir,
			mode: "none",
			devtool: false,
			entry: "./entry.js",
			target: "node",
			output: { path: path.join(dir, "dist") },
			optimization: { concatenateModules: false },
			...extraOptions
		});
		compiler.run((err, stats) => {
			if (err) return reject(err);
			if (stats.hasErrors()) {
				return reject(new Error(stats.toString({ all: false, errors: true })));
			}
			const compilation = stats.compilation;
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(compilation);
			});
		});
	});
};

const findModule = (compilation, name) => {
	for (const m of compilation.modules) {
		if (m.resource && path.basename(m.resource) === name) return m;
	}
	throw new Error(`Module ${name} not found`);
};

const pre = (compilation, name) =>
	compilation.moduleGraph.getPreOrderIndex(findModule(compilation, name));
const post = (compilation, name) =>
	compilation.moduleGraph.getPostOrderIndex(findModule(compilation, name));

describe("buildChunkGraph processQueue", () => {
	it("assigns pre-order and post-order indices in depth-first order", async () => {
		const c = await build({
			"entry.js": 'import "./a"; import "./b"; export default 1;',
			"a.js": 'import "./c"; export default "a";',
			"b.js": "export default 'b';",
			"c.js": "export default 'c';"
		});
		expect(pre(c, "entry.js")).toBe(0);
		expect(pre(c, "a.js")).toBe(1);
		expect(pre(c, "c.js")).toBe(2);
		expect(pre(c, "b.js")).toBe(3);

		expect(post(c, "c.js")).toBe(0);
		expect(post(c, "a.js")).toBe(1);
		expect(post(c, "b.js")).toBe(2);
		expect(post(c, "entry.js")).toBe(3);
	});

	it("visits a shared module only once (diamond dependency)", async () => {
		const c = await build({
			"entry.js": 'import "./a"; import "./b";',
			"a.js": 'import "./shared"; export default 1;',
			"b.js": 'import "./shared"; export default 2;',
			"shared.js": "export default 3;"
		});
		expect(pre(c, "entry.js")).toBe(0);
		expect(pre(c, "a.js")).toBe(1);
		expect(pre(c, "shared.js")).toBe(2);
		expect(pre(c, "b.js")).toBe(3);

		expect(post(c, "shared.js")).toBe(0);
		expect(post(c, "a.js")).toBe(1);
		expect(post(c, "b.js")).toBe(2);
		expect(post(c, "entry.js")).toBe(3);

		const chunk = [...c.chunks][0];
		expect(c.chunkGraph.getNumberOfChunkModules(chunk)).toBe(4);
	});

	it("terminates on circular dependencies and indexes each module once", async () => {
		const c = await build({
			"entry.js": 'import "./a";',
			"a.js": 'import "./b"; export default 1;',
			"b.js": 'import "./a"; export default 2;'
		});
		expect(pre(c, "entry.js")).toBe(0);
		expect(pre(c, "a.js")).toBe(1);
		expect(pre(c, "b.js")).toBe(2);
		expect(post(c, "b.js")).toBe(0);
		expect(post(c, "a.js")).toBe(1);
		expect(post(c, "entry.js")).toBe(2);
	});

	it("connects the entry module to the entry chunk and all modules to the chunk", async () => {
		const c = await build({
			"entry.js": 'import "./a";',
			"a.js": "export default 1;"
		});
		const chunk = [...c.chunks][0];
		const entry = findModule(c, "entry.js");
		const a = findModule(c, "a.js");
		expect(c.chunkGraph.getNumberOfEntryModules(chunk)).toBe(1);
		expect(c.chunkGraph.isEntryModuleInChunk(entry, chunk)).toBe(true);
		expect(c.chunkGraph.isEntryModuleInChunk(a, chunk)).toBe(false);
		expect(c.chunkGraph.isModuleInChunk(entry, chunk)).toBe(true);
		expect(c.chunkGraph.isModuleInChunk(a, chunk)).toBe(true);
	});

	it("records pre/post order indices on the chunk group", async () => {
		const c = await build({
			"entry.js": 'import "./a"; import "./b";',
			"a.js": 'import "./c"; export default 1;',
			"b.js": "export default 2;",
			"c.js": "export default 3;"
		});
		const ep = c.entrypoints.get("main");
		const m = (n) => findModule(c, n);
		expect(ep.getModulePreOrderIndex(m("entry.js"))).toBe(0);
		expect(ep.getModulePreOrderIndex(m("a.js"))).toBe(1);
		expect(ep.getModulePreOrderIndex(m("c.js"))).toBe(2);
		expect(ep.getModulePreOrderIndex(m("b.js"))).toBe(3);
		expect(ep.getModulePostOrderIndex(m("c.js"))).toBe(0);
		expect(ep.getModulePostOrderIndex(m("a.js"))).toBe(1);
		expect(ep.getModulePostOrderIndex(m("b.js"))).toBe(2);
		expect(ep.getModulePostOrderIndex(m("entry.js"))).toBe(3);
	});

	it("processes async blocks into separate chunks with their own group indices", async () => {
		const c = await build({
			"entry.js": 'import "./a"; import("./async"); import "./b";',
			"a.js": "export default 1;",
			"b.js": "export default 2;",
			"async.js": 'import "./deep"; export default 3;',
			"deep.js": "export default 4;"
		});
		const asyncModule = findModule(c, "async.js");
		const deep = findModule(c, "deep.js");
		const entry = findModule(c, "entry.js");
		expect(c.chunks.size).toBe(2);

		const asyncChunks = c.chunkGraph.getModuleChunks(asyncModule);
		expect(asyncChunks).toHaveLength(1);
		const asyncChunk = asyncChunks[0];
		expect(c.chunkGraph.isModuleInChunk(entry, asyncChunk)).toBe(false);
		expect(c.chunkGraph.isModuleInChunk(deep, asyncChunk)).toBe(true);
		expect(c.chunkGraph.getNumberOfEntryModules(asyncChunk)).toBe(0);

		const group = [...asyncChunk.groupsIterable][0];
		expect(group.getModulePreOrderIndex(asyncModule)).toBe(0);
		expect(group.getModulePreOrderIndex(deep)).toBe(1);
		expect(group.getModulePostOrderIndex(deep)).toBe(0);
		expect(group.getModulePostOrderIndex(asyncModule)).toBe(1);

		// global indices are unique and the sync ones come first
		expect(pre(c, "async.js")).toBeGreaterThan(pre(c, "b.js"));
		expect(pre(c, "deep.js")).toBe(pre(c, "async.js") + 1);
		expect(post(c, "async.js")).toBeGreaterThan(post(c, "deep.js"));

		const all = [...c.modules].map((m) => c.moduleGraph.getPreOrderIndex(m));
		expect(new Set(all).size).toBe(all.length);
		expect(all.sort((x, y) => x - y)).toEqual(all.map((_, i) => i));
		const allPost = [...c.modules]
			.map((m) => c.moduleGraph.getPostOrderIndex(m))
			.sort((x, y) => x - y);
		expect(allPost).toEqual(allPost.map((_, i) => i));
	});

	it("does not add modules to an async chunk when they are already available from the parent", async () => {
		const c = await build({
			"entry.js": 'import "./shared"; import("./async");',
			"shared.js": "export default 1;",
			"async.js": 'import "./shared"; import "./only"; export default 2;',
			"only.js": "export default 3;"
		});
		const shared = findModule(c, "shared.js");
		const only = findModule(c, "only.js");
		const asyncModule = findModule(c, "async.js");
		const asyncChunk = c.chunkGraph.getModuleChunks(asyncModule)[0];
		expect(c.chunkGraph.isModuleInChunk(shared, asyncChunk)).toBe(false);
		expect(c.chunkGraph.isModuleInChunk(only, asyncChunk)).toBe(true);
		expect(c.chunkGraph.getModuleChunks(shared)).toHaveLength(1);
	});

	it("handles multiple entrypoints sharing a module", async () => {
		const c = await build(
			{
				"a.js": 'import "./common"; export default 1;',
				"b.js": 'import "./common"; export default 2;',
				"common.js": "export default 3;"
			},
			{ entry: { a: "./a.js", b: "./b.js" } }
		);
		const common = findModule(c, "common.js");
		const aMod = findModule(c, "a.js");
		const bMod = findModule(c, "b.js");
		expect(c.chunkGraph.getModuleChunks(common)).toHaveLength(2);

		for (const [name, mod] of [
			["a", aMod],
			["b", bMod]
		]) {
			const ep = c.entrypoints.get(name);
			const chunk = ep.getEntrypointChunk();
			expect(c.chunkGraph.isEntryModuleInChunk(mod, chunk)).toBe(true);
			expect(ep.getModulePreOrderIndex(mod)).toBe(0);
			expect(ep.getModulePreOrderIndex(common)).toBe(1);
			expect(ep.getModulePostOrderIndex(common)).toBe(0);
			expect(ep.getModulePostOrderIndex(mod)).toBe(1);
		}

		const all = [...c.modules]
			.map((m) => c.moduleGraph.getPreOrderIndex(m))
			.sort((x, y) => x - y);
		expect(all).toEqual([0, 1, 2]);
		const allPost = [...c.modules]
			.map((m) => c.moduleGraph.getPostOrderIndex(m))
			.sort((x, y) => x - y);
		expect(allPost).toEqual([0, 1, 2]);
	});
});
