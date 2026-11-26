const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const collectGroups = (modules, out = []) => {
	for (const m of modules || []) {
		if (Array.isArray(m.children) && m.children.length > 0) {
			out.push(m);
			collectGroups(m.children, out);
		}
	}
	return out;
};

const runWebpack = (dir, entryFiles) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "development",
			devtool: false,
			context: dir,
			entry: path.join(dir, "index.js"),
			output: { path: path.join(dir, "dist") }
		});
		compiler.run((err, stats) => {
			if (err) return reject(err);
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(stats);
			});
		});
	});

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeAll(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-modulegroup-"));
		fs.writeFileSync(
			path.join(dir, "index.js"),
			[
				'require("./a");',
				'require("./b");',
				'require("./c");',
				'require("./d");'
			].join("\n")
		);
		fs.writeFileSync(path.join(dir, "a.js"), "module.exports = 'a';");
		fs.writeFileSync(
			path.join(dir, "b.js"),
			"module.exports = 'bbbbbbbbbbbbbbbbbbbb';"
		);
		fs.writeFileSync(
			path.join(dir, "c.js"),
			"module.exports = 'cccccccccccccccccccccccccccccccccccccc';"
		);
		fs.writeFileSync(path.join(dir, "d.js"), "module.exports = 1;");
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const getJson = async () => {
		const stats = await runWebpack(dir);
		return stats.toJson({
			all: false,
			modules: true,
			orphanModules: true,
			groupModulesByAttributes: true,
			groupModulesByType: false,
			groupModulesByCacheStatus: false,
			groupModulesByExtension: false,
			groupModulesByPath: false,
			groupModulesByLayer: false,
			modulesSpace: 10000,
			nestedModules: false,
			nestedModulesSpace: 10000
		});
	};

	it("produces at least one group whose size is the sum of its children's sizes", async () => {
		const json = await getJson();
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			const expected = group.children.reduce((acc, c) => acc + c.size, 0);
			expect(typeof group.size).toBe("number");
			expect(group.size).toBe(expected);
			expect(group.size).toBeGreaterThan(0);
		}
	});

	it("aggregates per-type sizes across children", async () => {
		const json = await getJson();
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			const expected = {};
			for (const child of group.children) {
				for (const key of Object.keys(child.sizes)) {
					expected[key] = (expected[key] || 0) + child.sizes[key];
				}
			}
			expect(group.sizes).toEqual(expected);
			expect(group.sizes.javascript).toBeGreaterThan(0);
		}
	});

	it("group size equals the sum of its sizes entries for single-type modules", async () => {
		const json = await getJson();
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			const total = Object.keys(group.sizes).reduce(
				(acc, k) => acc + group.sizes[k],
				0
			);
			expect(total).toBe(group.size);
		}
	});
});
