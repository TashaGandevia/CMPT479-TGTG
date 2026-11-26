const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const createProject = () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-module-group-"));
	const files = {
		"a.js": "module.exports = 'a';\n",
		"b.js": "module.exports = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';\n",
		"c.js": "module.exports = { c: 'cccccccccccc', d: [1, 2, 3, 4, 5] };\n",
		"d.js": "module.exports = function d() { return 'dd'; };\n",
		"index.js":
			"require('./a');\nrequire('./b');\nrequire('./c');\nrequire('./d');\n"
	};
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const removeDir = (dir) => {
	fs.rmSync(dir, { recursive: true, force: true });
};

const runWebpack = (dir) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			context: dir,
			entry: "./index.js",
			target: "node",
			devtool: false,
			output: { path: path.join(dir, "dist") }
		});
		compiler.run((err, stats) => {
			if (err) {
				return compiler.close(() => reject(err));
			}
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(stats);
			});
		});
	});

const collectGroups = (modules, result = []) => {
	for (const m of modules || []) {
		if (Array.isArray(m.children) && m.children.length > 0) {
			result.push(m);
			collectGroups(m.children, result);
		}
	}
	return result;
};

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	let dir;
	let json;

	beforeAll(async () => {
		dir = createProject();
		const stats = await runWebpack(dir);
		json = stats.toJson({
			all: false,
			modules: true,
			groupModulesByAttributes: true,
			groupModulesByCacheStatus: false,
			groupModulesByType: false,
			groupModulesByExtension: false,
			groupModulesByPath: false,
			groupModulesByLayer: false,
			dependentModules: true,
			orphanModules: true,
			nestedModules: true,
			modulesSpace: 1000,
			nestedModulesSpace: 1000
		});
	}, 60000);

	afterAll(() => {
		if (dir) removeDir(dir);
	});

	it("compiles without errors", () => {
		expect(json.errors === undefined || json.errors.length === 0).toBe(true);
		expect(Array.isArray(json.modules)).toBe(true);
	});

	it("creates at least one module group with children", () => {
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
	});

	it("group size equals the sum of the children sizes", () => {
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			const expected = group.children.reduce((acc, c) => acc + c.size, 0);
			expect(typeof group.size).toBe("number");
			expect(group.size).toBe(expected);
			expect(group.size).toBeGreaterThan(0);
		}
	});

	it("group sizes record equals the per-type sum of the children sizes", () => {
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
			expect(Object.keys(group.sizes).length).toBeGreaterThan(0);
		}
	});

	it("group sizes values add up to the group size for single-type modules", () => {
		const groups = collectGroups(json.modules);
		for (const group of groups) {
			const total = Object.values(group.sizes).reduce((a, b) => a + b, 0);
			expect(total).toBe(group.size);
		}
	});

	it("a group containing the leaf modules has size at least the sum of their file contents", () => {
		const groups = collectGroups(json.modules);
		const leafNames = ["./a.js", "./b.js", "./c.js", "./d.js"];
		const candidates = groups.filter((g) => {
			const names = g.children.map((c) => c.name);
			return leafNames.every((n) => names.includes(n));
		});
		if (candidates.length > 0) {
			const group = candidates[0];
			const sum = leafNames.reduce((acc, n) => {
				const child = group.children.find((c) => c.name === n);
				return acc + child.size;
			}, 0);
			expect(group.size).toBeGreaterThanOrEqual(sum);
		}
	});
});
