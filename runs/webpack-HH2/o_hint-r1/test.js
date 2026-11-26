const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const collectGroups = (modules, out = []) => {
	for (const m of modules || []) {
		if (m.type === "modules by attribute") out.push(m);
		if (Array.isArray(m.modules)) collectGroups(m.modules, out);
	}
	return out;
};

const runBuild = (dir, extraStats = {}) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "production",
			context: dir,
			entry: "./index.js",
			output: { path: path.join(dir, "dist") },
			optimization: { minimize: false }
		});
		compiler.run((err, stats) => {
			if (err) return reject(err);
			let json;
			try {
				json = stats.toJson({
					all: false,
					modules: true,
					orphanModules: true,
					nestedModules: true,
					groupModulesByAttributes: true,
					modulesSpace: 1000,
					...extraStats
				});
			} catch (e) {
				return compiler.close(() => reject(e));
			}
			compiler.close((err2) => (err2 ? reject(err2) : resolve(json)));
		});
	});

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeAll(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-modulegroup-"));
		fs.writeFileSync(
			path.join(dir, "a.js"),
			"export const a = 'aaaaaaaaaaaaaaaa';\n"
		);
		fs.writeFileSync(
			path.join(dir, "b.js"),
			"export const b = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';\n"
		);
		fs.writeFileSync(path.join(dir, "c.js"), "export const c = 'c';\n");
		fs.writeFileSync(
			path.join(dir, "index.js"),
			"import { a } from './a';\nimport { b } from './b';\nimport { c } from './c';\nconsole.log(a, b, c);\n"
		);
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it("creates attribute groups whose size is the sum of children sizes", async () => {
		const json = await runBuild(dir);
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			expect(Array.isArray(group.modules)).toBe(true);
			expect(group.modules.length).toBeGreaterThan(0);
			let sum = 0;
			for (const child of group.modules) sum += child.size;
			expect(typeof group.size).toBe("number");
			expect(group.size).toBe(sum);
		}
	});

	it("aggregates the per-type sizes of the children", async () => {
		const json = await runBuild(dir);
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			expect(typeof group.sizes).toBe("object");
			const expected = {};
			for (const child of group.modules) {
				for (const key of Object.keys(child.sizes || {})) {
					expected[key] = (expected[key] || 0) + child.sizes[key];
				}
			}
			expect(group.sizes).toEqual(expected);
			// total of the per-type sizes matches the total size
			const total = Object.values(group.sizes).reduce((x, y) => x + y, 0);
			expect(total).toBe(group.size);
		}
	});

	it("reports positive sizes for a group with real modules", async () => {
		const json = await runBuild(dir);
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		const group = groups[0];
		expect(group.size).toBeGreaterThan(0);
		expect(Object.keys(group.sizes).length).toBeGreaterThan(0);
	});
});
