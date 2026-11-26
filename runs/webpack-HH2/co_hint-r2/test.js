const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const runWebpack = (context, config) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			devtool: false,
			context,
			entry: "./index.js",
			output: { path: path.join(context, "dist") },
			...config
		});
		compiler.run((err, stats) => {
			if (err) return reject(err);
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(stats);
			});
		});
	});

const findGroups = (modules, result = []) => {
	for (const m of modules || []) {
		if (Array.isArray(m.modules) && /^modules by/.test(m.type || "")) {
			result.push(m);
		}
		if (Array.isArray(m.modules)) findGroups(m.modules, result);
	}
	return result;
};

const flattenLeaves = (modules, result = []) => {
	for (const m of modules || []) {
		if (/^modules by/.test(m.type || "") && Array.isArray(m.modules)) {
			flattenLeaves(m.modules, result);
		} else {
			result.push(m);
		}
	}
	return result;
};

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-modulegroup-"));
	});

	afterEach(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const toJson = (stats) =>
		stats.toJson({
			all: false,
			modules: true,
			nestedModules: true,
			groupModulesByAttributes: true,
			groupModulesByType: false,
			groupModulesByPath: false,
			groupModulesByExtension: false,
			groupModulesByCacheStatus: false,
			groupModulesByLayer: false,
			modulesSpace: 1000
		});

	it("sums size and per-type sizes of the grouped modules", async () => {
		fs.writeFileSync(
			path.join(dir, "index.js"),
			"require('./a'); require('./b'); require('./c'); require('./d.txt');"
		);
		fs.writeFileSync(path.join(dir, "a.js"), "module.exports = 'aaaa';");
		fs.writeFileSync(
			path.join(dir, "b.js"),
			"module.exports = 'bbbbbbbbbbbbbbbb';"
		);
		fs.writeFileSync(path.join(dir, "c.js"), "module.exports = 1;");
		fs.writeFileSync(path.join(dir, "d.txt"), "some text content");

		const stats = await runWebpack(dir, {
			module: {
				rules: [{ test: /\.txt$/, type: "asset/source" }]
			}
		});
		const json = toJson(stats);
		const groups = findGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);

		for (const group of groups) {
			const leaves = flattenLeaves(group.modules);
			expect(leaves.length).toBeGreaterThan(0);
			let expectedSize = 0;
			const expectedSizes = {};
			for (const child of leaves) {
				expectedSize += child.size;
				for (const key of Object.keys(child.sizes || {})) {
					expectedSizes[key] = (expectedSizes[key] || 0) + child.sizes[key];
				}
			}
			expect(typeof group.size).toBe("number");
			expect(group.size).toBe(expectedSize);
			expect(group.size).toBeGreaterThan(0);
			expect(group.sizes).toEqual(expectedSizes);
		}
	});

	it("produces a group whose size equals the total of all module sizes", async () => {
		fs.writeFileSync(
			path.join(dir, "index.js"),
			"require('./a'); require('./b');"
		);
		fs.writeFileSync(path.join(dir, "a.js"), "module.exports = 'a';");
		fs.writeFileSync(path.join(dir, "b.js"), "module.exports = 'bb';");

		const stats = await runWebpack(dir);
		const json = toJson(stats);
		const groups = findGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		const group = groups[0];
		const leaves = flattenLeaves(group.modules);
		const total = leaves.reduce((acc, m) => acc + m.size, 0);
		expect(group.size).toBe(total);
		const jsTotal = leaves.reduce(
			(acc, m) => acc + ((m.sizes && m.sizes.javascript) || 0),
			0
		);
		expect(group.sizes.javascript).toBe(jsTotal);
	});
});
