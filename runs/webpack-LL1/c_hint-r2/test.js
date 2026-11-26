const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-LL1-"));
let counter = 0;

const createProject = (files) => {
	const dir = path.join(tmpRoot, `p${counter++}`);
	for (const [name, content] of Object.entries(files)) {
		const file = path.join(dir, name);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, content);
	}
	return dir;
};

const build = (dir, extra = {}) =>
	new Promise((resolve, reject) => {
		const compiler = webpack(
			{
				mode: "none",
				context: dir,
				entry: "./index.js",
				devtool: false,
				target: "node",
				output: { path: path.join(dir, "dist") },
				...extra
			},
			(err, stats) => {
				if (err) return reject(err);
				if (stats.hasErrors()) {
					return reject(new Error(stats.toString({ all: false, errors: true })));
				}
				const { compilation } = stats;
				const { chunkGraph } = compilation;
				const result = { initial: [], async: [] };
				for (const chunk of compilation.chunks) {
					const names = [];
					for (const m of chunkGraph.getChunkModules(chunk)) {
						const resource = m.resource || m.rootModule?.resource;
						if (resource && !resource.includes("dist")) {
							names.push(path.basename(resource));
						}
					}
					names.sort();
					(chunk.canBeInitial() ? result.initial : result.async).push(names);
				}
				resolve(result);
			}
		);
	});

afterAll(() => {
	fs.rmSync(tmpRoot, { recursive: true, force: true });
});

describe("processBlock (via buildChunkGraph)", () => {
	it("adds statically referenced modules to the entry chunk", async () => {
		const dir = createProject({
			"index.js": 'import { a } from "./a"; console.log(a);',
			"a.js": 'import { b } from "./b"; export const a = b + 1;',
			"b.js": "export const b = 1;"
		});
		const res = await build(dir);
		expect(res.initial).toHaveLength(1);
		expect(res.async).toHaveLength(0);
		expect(res.initial[0]).toEqual(["a.js", "b.js", "index.js"]);
	}, 30000);

	it("traverses nested blocks and creates separate chunks for async imports", async () => {
		const dir = createProject({
			"index.js": 'import("./async").then(m => console.log(m));',
			"async.js": 'import x from "./dep"; export default x;',
			"dep.js": "export default 42;"
		});
		const res = await build(dir);
		expect(res.initial).toEqual([["index.js"]]);
		expect(res.async).toHaveLength(1);
		expect(res.async[0]).toEqual(["async.js", "dep.js"]);
	}, 30000);

	it("skips modules already available from parent chunk groups", async () => {
		const dir = createProject({
			"index.js": 'import "./shared"; import("./async");',
			"shared.js": "export const s = 1;",
			"async.js": 'import { s } from "./shared"; import "./own"; console.log(s);',
			"own.js": "export const o = 1;"
		});
		const res = await build(dir);
		expect(res.initial).toEqual([["index.js", "shared.js"]]);
		expect(res.async).toEqual([["async.js", "own.js"]]);
	}, 30000);

	it("handles circular dependencies without duplicating modules", async () => {
		const dir = createProject({
			"index.js": 'import { a } from "./a"; console.log(a);',
			"a.js": 'import { b } from "./b"; export const a = () => b;',
			"b.js": 'import { a } from "./a"; export const b = () => a;'
		});
		const res = await build(dir);
		expect(res.initial).toEqual([["a.js", "b.js", "index.js"]]);
	}, 30000);

	it("handles the same module referenced from several blocks", async () => {
		const dir = createProject({
			"index.js": 'import("./x"); import("./y");',
			"x.js": 'import "./common"; export default 1;',
			"y.js": 'import "./common"; export default 2;',
			"common.js": "export default 3;"
		});
		const res = await build(dir);
		expect(res.initial).toEqual([["index.js"]]);
		expect(res.async).toHaveLength(2);
		const all = res.async.flat();
		expect(all).toContain("x.js");
		expect(all).toContain("y.js");
		expect(all).toContain("common.js");
	}, 30000);

	it("does not include modules behind inactive connections", async () => {
		const dir = createProject({
			"index.js": 'import { a } from "./lib"; console.log(a);',
			"lib/package.json": JSON.stringify({ sideEffects: false }),
			"lib/index.js": 'export { a } from "./a"; export { b } from "./b";',
			"lib/a.js": "export const a = 1;",
			"lib/b.js": "export const b = 2;"
		});
		const res = await build(dir, {
			optimization: {
				usedExports: true,
				providedExports: true,
				sideEffects: true
			}
		});
		const all = res.initial.flat();
		expect(all).toContain("index.js");
		expect(all).toContain("a.js");
		expect(all).not.toContain("b.js");
	}, 30000);
});
