const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack.js");

jest.setTimeout(60000);

const tmpRoots = [];

const createProject = (files) => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL1-"));
	tmpRoots.push(root);
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(root, name), content);
	}
	return root;
};

const compile = (files, extraOptions = {}) => {
	const root = createProject(files);
	return new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "development",
			devtool: false,
			context: root,
			entry: "./entry.js",
			target: "node",
			output: { path: path.join(root, "dist") },
			optimization: {
				concatenateModules: false,
				sideEffects: false,
				usedExports: false,
				splitChunks: false,
				runtimeChunk: false,
				...extraOptions
			}
		});
		compiler.run((err, stats) => {
			if (err) return reject(err);
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(stats.compilation);
			});
		});
	});
};

const moduleNames = (compilation, chunk) =>
	Array.from(compilation.chunkGraph.getChunkModulesIterable(chunk))
		.filter((m) => m.resource)
		.map((m) => path.basename(m.resource))
		.sort();

const chunkWithModule = (compilation, name) =>
	Array.from(compilation.chunks).filter((c) =>
		moduleNames(compilation, c).includes(name)
	);

const findModule = (compilation, name) =>
	Array.from(compilation.modules).find(
		(m) => m.resource && path.basename(m.resource) === name
	);

afterAll(() => {
	for (const root of tmpRoots) {
		try {
			fs.rmSync(root, { recursive: true, force: true });
		} catch (_err) {
			// ignore
		}
	}
});

describe("buildChunkGraph processBlock (via webpack)", () => {
	it("adds all synchronously referenced modules to the entry chunk", async () => {
		const compilation = await compile({
			"entry.js": 'import "./a.js"; import "./b.js";',
			"a.js": "export default 1;",
			"b.js": "export default 2;"
		});
		expect(compilation.errors).toHaveLength(0);
		expect(compilation.chunks.size).toBe(1);
		const [chunk] = compilation.chunks;
		expect(moduleNames(compilation, chunk)).toEqual([
			"a.js",
			"b.js",
			"entry.js"
		]);
	});

	it("assigns pre-order indices following reference order", async () => {
		const compilation = await compile({
			"entry.js": 'import "./a.js"; import "./b.js";',
			"a.js": "export default 1;",
			"b.js": "export default 2;"
		});
		const mg = compilation.moduleGraph;
		const entryIdx = mg.getPreOrderIndex(findModule(compilation, "entry.js"));
		const aIdx = mg.getPreOrderIndex(findModule(compilation, "a.js"));
		const bIdx = mg.getPreOrderIndex(findModule(compilation, "b.js"));
		expect(entryIdx).toBeLessThan(aIdx);
		expect(aIdx).toBeLessThan(bIdx);
	});

	it("handles a module referenced multiple times only once per chunk", async () => {
		const compilation = await compile({
			"entry.js": 'import "./a.js"; require("./a.js"); import "./a.js";',
			"a.js": "export default 1;"
		});
		expect(compilation.errors).toHaveLength(0);
		const [chunk] = compilation.chunks;
		expect(moduleNames(compilation, chunk)).toEqual(["a.js", "entry.js"]);
	});

	it("handles circular dependencies", async () => {
		const compilation = await compile({
			"entry.js": 'require("./a.js");',
			"a.js": 'require("./b.js"); module.exports = 1;',
			"b.js": 'require("./a.js"); module.exports = 2;'
		});
		expect(compilation.errors).toHaveLength(0);
		expect(compilation.chunks.size).toBe(1);
		const [chunk] = compilation.chunks;
		expect(moduleNames(compilation, chunk)).toEqual([
			"a.js",
			"b.js",
			"entry.js"
		]);
	});

	it("creates a separate chunk for async blocks", async () => {
		const compilation = await compile({
			"entry.js": 'import("./async.js");',
			"async.js": 'import "./dep.js"; export default 1;',
			"dep.js": "export default 2;"
		});
		expect(compilation.errors).toHaveLength(0);
		expect(compilation.chunks.size).toBe(2);
		expect(chunkWithModule(compilation, "entry.js")).toHaveLength(1);
		const entryChunk = chunkWithModule(compilation, "entry.js")[0];
		expect(moduleNames(compilation, entryChunk)).toEqual(["entry.js"]);
		const asyncChunk = chunkWithModule(compilation, "async.js")[0];
		expect(asyncChunk).not.toBe(entryChunk);
		expect(moduleNames(compilation, asyncChunk)).toEqual([
			"async.js",
			"dep.js"
		]);
	});

	it("skips modules already available from parent chunks", async () => {
		const compilation = await compile({
			"entry.js": 'import "./shared.js"; import("./async.js");',
			"async.js": 'import "./shared.js"; import "./own.js";',
			"shared.js": "export default 1;",
			"own.js": "export default 2;"
		});
		expect(compilation.errors).toHaveLength(0);
		expect(chunkWithModule(compilation, "shared.js")).toHaveLength(1);
		const asyncChunk = chunkWithModule(compilation, "async.js")[0];
		expect(moduleNames(compilation, asyncChunk)).toEqual([
			"async.js",
			"own.js"
		]);
	});

	it("includes shared modules in sibling chunks when not available from parents", async () => {
		const compilation = await compile({
			"entry.js": 'import("./x.js"); import("./y.js");',
			"x.js": 'import "./shared.js";',
			"y.js": 'import "./shared.js";',
			"shared.js": "export default 1;"
		});
		expect(compilation.errors).toHaveLength(0);
		expect(chunkWithModule(compilation, "shared.js")).toHaveLength(2);
		expect(chunkWithModule(compilation, "x.js")).toHaveLength(1);
		expect(chunkWithModule(compilation, "y.js")).toHaveLength(1);
	});

	it("traverses nested async blocks", async () => {
		const compilation = await compile({
			"entry.js": 'import("./one.js");',
			"one.js": 'import("./two.js"); export default 1;',
			"two.js": 'import("./three.js"); export default 2;',
			"three.js": "export default 3;"
		});
		expect(compilation.errors).toHaveLength(0);
		expect(compilation.chunks.size).toBe(4);
		for (const name of ["entry.js", "one.js", "two.js", "three.js"]) {
			const chunks = chunkWithModule(compilation, name);
			expect(chunks).toHaveLength(1);
			expect(moduleNames(compilation, chunks[0])).toEqual([name]);
		}
	});

	it("handles multiple async blocks inside a single module", async () => {
		const compilation = await compile({
			"entry.js":
				'import("./a.js", /* webpackChunkName: "ca" */); import("./b.js");',
			"a.js": "export default 1;",
			"b.js": "export default 2;"
		});
		expect(compilation.errors).toHaveLength(0);
		expect(compilation.chunks.size).toBe(3);
		expect(chunkWithModule(compilation, "a.js")[0]).not.toBe(
			chunkWithModule(compilation, "b.js")[0]
		);
	});

	it("skips inactive connections (unused require in dead branch)", async () => {
		const compilation = await compile({
			"entry.js": 'if (false) { require("./dead.js"); } require("./live.js");',
			"dead.js": "module.exports = 1;",
			"live.js": "module.exports = 2;"
		});
		expect(compilation.errors).toHaveLength(0);
		const names = Array.from(compilation.chunks).flatMap((c) =>
			moduleNames(compilation, c)
		);
		expect(names).toContain("live.js");
		expect(names).not.toContain("dead.js");
	});
});
