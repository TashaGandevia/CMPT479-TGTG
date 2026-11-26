const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const tmpRoots = [];

const makeProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-moduleGroup-"));
	tmpRoots.push(dir);
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const compile = (dir, extra = {}) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			context: dir,
			entry: "./index.js",
			devtool: false,
			target: "node",
			output: { path: path.join(dir, "dist") },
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

const toJson = (stats) =>
	stats.toJson({
		all: false,
		modules: true,
		groupModulesByAttributes: true,
		groupModulesByPath: false,
		groupModulesByExtension: false,
		groupModulesByType: false,
		groupModulesByCacheStatus: false,
		groupModulesByLayer: false,
		orphanModules: true,
		dependentModules: true,
		runtimeModules: false,
		cachedModules: true,
		modulesSpace: 1000,
		nestedModulesSpace: 1000
	});

const collectGroups = (modules, out = []) => {
	for (const m of modules || []) {
		if (m.type && /^modules by /.test(m.type)) {
			out.push(m);
		}
		if (m.children) collectGroups(m.children, out);
	}
	return out;
};

const flattenLeaves = (children) => {
	const leaves = [];
	for (const c of children) {
		if (c.children && /^modules by /.test(c.type || "")) {
			leaves.push(...flattenLeaves(c.children));
		} else {
			leaves.push(c);
		}
	}
	return leaves;
};

afterAll(() => {
	for (const dir of tmpRoots) {
		try {
			fs.rmSync(dir, { recursive: true, force: true });
		} catch (_err) {
			// ignore
		}
	}
});

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	it("sums size of children into the group size", async () => {
		const a = "module.exports = 'a';\n";
		const b = "module.exports = 'bbbbbbbb';\n";
		const c = "module.exports = 'cccccccccccccccc';\n";
		const index =
			"require('./a');\nrequire('./b');\nrequire('./c');\n";
		const dir = makeProject({
			"index.js": index,
			"a.js": a,
			"b.js": b,
			"c.js": c
		});
		const stats = await compile(dir);
		const json = toJson(stats);
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);

		const total = a.length + b.length + c.length + index.length;
		const builtGroup = groups.find((g) => g.built === true);
		expect(builtGroup).toBeDefined();

		for (const group of groups) {
			const childSizeSum = group.children.reduce((s, ch) => s + ch.size, 0);
			expect(group.size).toBe(childSizeSum);
			expect(group.size).toBeGreaterThan(0);
		}

		// All modules are grouped in the "built" group (or its subgroups)
		const leaves = flattenLeaves(builtGroup.children);
		expect(leaves.length).toBeGreaterThanOrEqual(1);
		expect(builtGroup.size).toBe(total);
		expect(builtGroup.sizes).toEqual({ javascript: total });
	});

	it("merges per-type sizes by key across children", async () => {
		const index = "require('./a');\nrequire('./b');\nrequire('./file.txt');\n";
		const dir = makeProject({
			"index.js": index,
			"a.js": "module.exports = 1;\n",
			"b.js": "module.exports = 22222;\n",
			"file.txt": "hello world"
		});
		const stats = await compile(dir, {
			module: {
				rules: [{ test: /\.txt$/, type: "asset/resource" }]
			}
		});
		const json = toJson(stats);
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);

		for (const group of groups) {
			const keys = new Set();
			for (const child of group.children) {
				for (const k of Object.keys(child.sizes)) keys.add(k);
			}
			expect(new Set(Object.keys(group.sizes))).toEqual(keys);
			for (const k of keys) {
				const expected = group.children.reduce(
					(s, ch) => s + (ch.sizes[k] || 0),
					0
				);
				expect(group.sizes[k]).toBe(expected);
			}
			const childSizeSum = group.children.reduce((s, ch) => s + ch.size, 0);
			expect(group.size).toBe(childSizeSum);
		}
	});

	it("returns a group with size and sizes properties of correct types", async () => {
		const dir = makeProject({
			"index.js": "require('./a');\n",
			"a.js": "module.exports = 1;\n"
		});
		const stats = await compile(dir);
		const json = toJson(stats);
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			expect(typeof group.size).toBe("number");
			expect(typeof group.sizes).toBe("object");
			for (const v of Object.values(group.sizes)) {
				expect(typeof v).toBe("number");
			}
		}
	});
});
