const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const tmpDirs = [];

const createProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL1-"));
	tmpDirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const build = (files, extraOptions = {}) => {
	const dir = createProject(files);
	const compiler = webpack({
		mode: "none",
		context: dir,
		entry: "./entry.js",
		target: "node",
		devtool: false,
		output: {
			path: path.join(dir, "dist"),
			filename: "[name].js",
			chunkFilename: "[name].js"
		},
		optimization: {
			concatenateModules: false,
			sideEffects: false,
			usedExports: false,
			providedExports: false,
			splitChunks: false,
			runtimeChunk: false,
			chunkIds: "named",
			moduleIds: "named"
		},
		...extraOptions
	});
	return new Promise((resolve, reject) => {
		compiler.run((err, stats) => {
			compiler.close((err2) => {
				if (err || err2) return reject(err || err2);
				if (stats.hasErrors()) {
					return reject(new Error(stats.toString({ all: false, errors: true })));
				}
				resolve(stats.compilation);
			});
		});
	});
};

const moduleNames = (compilation, chunk) =>
	Array.from(compilation.chunkGraph.getChunkModules(chunk))
		.map((m) => m.resource)
		.filter(Boolean)
		.map((r) => path.basename(r))
		.sort();

const namedChunkModules = (compilation, name) => {
	const chunk = compilation.namedChunks.get(name);
	expect(chunk).toBeDefined();
	return moduleNames(compilation, chunk);
};

afterAll(() => {
	for (const dir of tmpDirs) {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

describe("processBlock (via buildChunkGraph)", () => {
	jest.setTimeout(60000);

	it("adds statically referenced modules to the entry chunk", async () => {
		const compilation = await build({
			"entry.js": "import './a'; require('./b');",
			"a.js": "import './c'; export default 1;",
			"b.js": "module.exports = 2;",
			"c.js": "export default 3;"
		});
		expect(namedChunkModules(compilation, "main")).toEqual([
			"a.js",
			"b.js",
			"c.js",
			"entry.js"
		]);
		expect(compilation.chunks.size).toBe(1);
	});

	it("handles circular dependencies", async () => {
		const compilation = await build({
			"entry.js": "import './a';",
			"a.js": "import './b'; export const a = 1;",
			"b.js": "import './a'; export const b = 2;"
		});
		expect(namedChunkModules(compilation, "main")).toEqual([
			"a.js",
			"b.js",
			"entry.js"
		]);
	});

	it("creates a separate chunk for async blocks", async () => {
		const compilation = await build({
			"entry.js": "import(/* webpackChunkName: 'async' */ './async');",
			"async.js": "import './dep'; export default 1;",
			"dep.js": "export default 2;"
		});
		expect(namedChunkModules(compilation, "main")).toEqual(["entry.js"]);
		expect(namedChunkModules(compilation, "async")).toEqual([
			"async.js",
			"dep.js"
		]);
	});

	it("skips modules already available from the parent chunk", async () => {
		const compilation = await build({
			"entry.js":
				"import './shared'; import(/* webpackChunkName: 'async' */ './async');",
			"async.js": "import './shared'; import './own'; export default 1;",
			"shared.js": "export default 1;",
			"own.js": "export default 2;"
		});
		expect(namedChunkModules(compilation, "main")).toEqual([
			"entry.js",
			"shared.js"
		]);
		expect(namedChunkModules(compilation, "async")).toEqual([
			"async.js",
			"own.js"
		]);
	});

	it("includes modules in async chunks when the parent does not provide them", async () => {
		const compilation = await build({
			"entry.js":
				"import(/* webpackChunkName: 'x' */ './x'); import(/* webpackChunkName: 'y' */ './y');",
			"x.js": "import './shared'; export default 1;",
			"y.js": "import './shared'; export default 2;",
			"shared.js": "export default 3;"
		});
		expect(namedChunkModules(compilation, "main")).toEqual(["entry.js"]);
		expect(namedChunkModules(compilation, "x")).toEqual([
			"shared.js",
			"x.js"
		]);
		expect(namedChunkModules(compilation, "y")).toEqual([
			"shared.js",
			"y.js"
		]);
	});

	it("handles nested async blocks", async () => {
		const compilation = await build({
			"entry.js": "import(/* webpackChunkName: 'a' */ './a');",
			"a.js":
				"import './adep'; import(/* webpackChunkName: 'b' */ './b'); export default 1;",
			"adep.js": "export default 1;",
			"b.js": "import './adep'; import './bdep'; export default 2;",
			"bdep.js": "export default 3;"
		});
		expect(namedChunkModules(compilation, "main")).toEqual(["entry.js"]);
		expect(namedChunkModules(compilation, "a")).toEqual(["a.js", "adep.js"]);
		// adep is available through parent chunk a
		expect(namedChunkModules(compilation, "b")).toEqual(["b.js", "bdep.js"]);
		const a = compilation.namedChunks.get("a");
		const b = compilation.namedChunks.get("b");
		const parents = new Set();
		for (const group of b.groupsIterable) {
			for (const parent of group.parentsIterable) {
				for (const c of parent.chunks) parents.add(c);
			}
		}
		expect(parents.has(a)).toBe(true);
	});

	it("handles multiple async blocks inside a single module", async () => {
		const compilation = await build({
			"entry.js":
				"import(/* webpackChunkName: 'p' */ './p'); import(/* webpackChunkName: 'q' */ './q'); import(/* webpackChunkName: 'p' */ './p');",
			"p.js": "export default 1;",
			"q.js": "export default 2;"
		});
		expect(namedChunkModules(compilation, "p")).toEqual(["p.js"]);
		expect(namedChunkModules(compilation, "q")).toEqual(["q.js"]);
		expect(compilation.chunks.size).toBe(3);
	});

	it("processes modules reachable from multiple entries per entry chunk", async () => {
		const compilation = await build(
			{
				"entry.js": "import './shared'; import './one';",
				"other.js": "import './shared'; import './two';",
				"shared.js": "export default 0;",
				"one.js": "export default 1;",
				"two.js": "export default 2;"
			},
			{ entry: { first: "./entry.js", second: "./other.js" } }
		);
		expect(namedChunkModules(compilation, "first")).toEqual([
			"entry.js",
			"one.js",
			"shared.js"
		]);
		expect(namedChunkModules(compilation, "second")).toEqual([
			"other.js",
			"shared.js",
			"two.js"
		]);
	});

	it("does not include modules from dead (inactive) branches", async () => {
		const compilation = await build({
			"entry.js": "if (false) { require('./dead'); } require('./live');",
			"dead.js": "module.exports = 'dead';",
			"live.js": "module.exports = 'live';"
		});
		const names = namedChunkModules(compilation, "main");
		expect(names).toContain("live.js");
		expect(names).toContain("entry.js");
		expect(names).not.toContain("dead.js");
	});
});
