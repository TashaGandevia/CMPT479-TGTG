const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const tmpDirs = [];

const createProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-ll1-"));
	tmpDirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const build = (files, extraConfig = {}) =>
	new Promise((resolve, reject) => {
		const dir = createProject(files);
		const compiler = webpack(
			{
				mode: "development",
				devtool: false,
				target: "node",
				context: dir,
				entry: "./index.js",
				output: { path: path.join(dir, "dist") },
				optimization: {
					minimize: false,
					concatenateModules: false,
					splitChunks: false,
					chunkIds: "named"
				},
				...extraConfig
			},
			(err, stats) => {
				if (err) return reject(err);
				if (stats.hasErrors()) {
					return reject(new Error(stats.toString({ all: false, errors: true })));
				}
				const { compilation } = stats;
				const { chunkGraph } = compilation;
				const result = {};
				for (const chunk of compilation.chunks) {
					const name = chunk.name || `id:${chunk.id}`;
					const modules = [];
					for (const m of chunkGraph.getChunkModulesIterable(chunk)) {
						if (m.resource) modules.push(path.basename(m.resource));
					}
					result[name] = modules.sort();
				}
				resolve({ chunks: result, compilation });
			}
		);
		if (!compiler) reject(new Error("no compiler"));
	});

afterAll(() => {
	for (const dir of tmpDirs) {
		try {
			fs.rmSync(dir, { recursive: true, force: true });
		} catch (_err) {
			// ignore
		}
	}
});

describe("processBlock (via buildChunkGraph)", () => {
	jest.setTimeout(60000);

	it("adds all synchronously referenced modules to the same chunk", async () => {
		const { chunks } = await build({
			"index.js": "require('./a'); require('./b');",
			"a.js": "module.exports = 'a';",
			"b.js": "module.exports = require('./c');",
			"c.js": "module.exports = 'c';"
		});
		expect(Object.keys(chunks)).toEqual(["main"]);
		expect(chunks.main).toEqual(["a.js", "b.js", "c.js", "index.js"]);
	});

	it("puts modules from async blocks into separate chunks", async () => {
		const { chunks } = await build({
			"index.js": "require('./a'); import(/* webpackChunkName: 'async' */ './b');",
			"a.js": "module.exports = 'a';",
			"b.js": "module.exports = 'b';"
		});
		expect(chunks.main).toEqual(["a.js", "index.js"]);
		expect(chunks.async).toEqual(["b.js"]);
	});

	it("skips modules already available in parent chunks", async () => {
		const { chunks } = await build({
			"index.js": "require('./a'); import(/* webpackChunkName: 'async' */ './b');",
			"a.js": "module.exports = 'a';",
			"b.js": "module.exports = require('./a') + 'b';"
		});
		expect(chunks.main).toEqual(["a.js", "index.js"]);
		expect(chunks.async).toEqual(["b.js"]);
	});

	it("traverses nested blocks (async inside async)", async () => {
		const { chunks } = await build({
			"index.js": "import(/* webpackChunkName: 'one' */ './one');",
			"one.js":
				"require('./shared'); import(/* webpackChunkName: 'two' */ './two'); module.exports = 1;",
			"two.js": "module.exports = require('./shared');",
			"shared.js": "module.exports = 'shared';"
		});
		expect(chunks.main).toEqual(["index.js"]);
		expect(chunks.one).toEqual(["one.js", "shared.js"]);
		expect(chunks.two).toEqual(["two.js"]);
	});

	it("handles multiple async blocks in the same module", async () => {
		const { chunks } = await build({
			"index.js":
				"import(/* webpackChunkName: 'x' */ './x'); import(/* webpackChunkName: 'y' */ './y');",
			"x.js": "module.exports = 'x';",
			"y.js": "module.exports = 'y';"
		});
		expect(chunks.main).toEqual(["index.js"]);
		expect(chunks.x).toEqual(["x.js"]);
		expect(chunks.y).toEqual(["y.js"]);
	});

	it("handles circular dependencies without duplicating modules", async () => {
		const { chunks, compilation } = await build({
			"index.js": "require('./a');",
			"a.js": "exports.b = require('./b');",
			"b.js": "exports.a = require('./a');"
		});
		expect(chunks.main).toEqual(["a.js", "b.js", "index.js"]);
		expect(compilation.chunks.size).toBe(1);
	});

	it("handles modules without any dependencies or blocks", async () => {
		const { chunks } = await build({
			"index.js": "module.exports = 1;"
		});
		expect(chunks.main).toEqual(["index.js"]);
	});

	it("keeps the same module in sibling async chunks when not in the parent", async () => {
		const { chunks } = await build({
			"index.js":
				"import(/* webpackChunkName: 'x' */ './x'); import(/* webpackChunkName: 'y' */ './y');",
			"x.js": "module.exports = require('./s');",
			"y.js": "module.exports = require('./s');",
			"s.js": "module.exports = 's';"
		});
		expect(chunks.x).toEqual(["s.js", "x.js"]);
		expect(chunks.y).toEqual(["s.js", "y.js"]);
		expect(chunks.main).toEqual(["index.js"]);
	});

	it("handles ESM static imports together with dynamic imports", async () => {
		const { chunks } = await build({
			"index.js":
				"import a from './a'; import(/* webpackChunkName: 'lazy' */ './lazy'); console.log(a);",
			"a.js": "export default 'a';",
			"lazy.js": "import a from './a'; import c from './c'; export default a + c;",
			"c.js": "export default 'c';"
		});
		expect(chunks.main).toEqual(["a.js", "index.js"]);
		expect(chunks.lazy).toEqual(["c.js", "lazy.js"]);
	});
});
