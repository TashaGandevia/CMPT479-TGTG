const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const runWebpack = (context, extra = {}) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			devtool: false,
			context,
			entry: "./index.js",
			output: { path: path.join(context, "dist") },
			optimization: { concatenateModules: false },
			...extra
		});
		compiler.run((err, stats) => {
			if (err) return reject(err);
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(stats);
			});
		});
	});

// collect group objects (objects with nested `modules` and no identifier)
const collectGroups = (modules, out = []) => {
	for (const m of modules || []) {
		if (Array.isArray(m.modules)) {
			if (m.identifier === undefined) out.push(m);
			collectGroups(m.modules, out);
		}
	}
	return out;
};

const sumSizes = (children) => {
	const sizes = {};
	let size = 0;
	for (const c of children) {
		size += c.size;
		for (const k of Object.keys(c.sizes || {})) {
			sizes[k] = (sizes[k] || 0) + c.sizes[k];
		}
	}
	return { size, sizes };
};

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "wp-modulegroup-"));
	});

	afterEach(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it("aggregates size and sizes of grouped modules", async () => {
		fs.writeFileSync(
			path.join(dir, "index.js"),
			"import './a'; import './b'; import './c'; import './d';\n"
		);
		fs.writeFileSync(path.join(dir, "a.js"), "export const a = 1;\n");
		fs.writeFileSync(
			path.join(dir, "b.js"),
			"export const b = 'some longer content here';\n"
		);
		fs.writeFileSync(path.join(dir, "c.js"), "export const c = [1,2,3,4,5];\n");
		fs.writeFileSync(path.join(dir, "d.js"), "export default function d() {}\n");

		const stats = await runWebpack(dir);
		const json = stats.toJson({
			all: false,
			modules: true,
			modulesSpace: 1000,
			groupModulesByAttributes: true,
			groupModulesByCacheStatus: true,
			runtimeModules: false,
			nestedModules: false
		});

		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);

		for (const group of groups) {
			expect(typeof group.size).toBe("number");
			expect(typeof group.sizes).toBe("object");
			if (group.filteredModules) continue;
			const expected = sumSizes(group.modules);
			expect(group.size).toBe(expected.size);
			expect(group.sizes).toEqual(expected.sizes);
		}
	});

	it("group sizes are positive and sizes values sum to size", async () => {
		fs.writeFileSync(
			path.join(dir, "index.js"),
			"import './a'; import './b'; import './c';\n"
		);
		fs.writeFileSync(path.join(dir, "a.js"), "export const a = 1;\n");
		fs.writeFileSync(path.join(dir, "b.js"), "export const b = 2;\n");
		fs.writeFileSync(path.join(dir, "c.js"), "export const c = 3;\n");

		const stats = await runWebpack(dir);
		const json = stats.toJson({
			all: false,
			modules: true,
			modulesSpace: 1000,
			groupModulesByAttributes: true,
			runtimeModules: false,
			nestedModules: false
		});

		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			expect(group.size).toBeGreaterThan(0);
			const total = Object.values(group.sizes).reduce((a, b) => a + b, 0);
			expect(total).toBe(group.size);
		}
	});
});
