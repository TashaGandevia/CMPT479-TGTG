const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

/**
 * Recursively collect objects that look like module groups:
 * they have a `children` array of objects carrying `size` and `sizes`,
 * and they have their own `size` and `sizes`.
 */
const collectGroups = (node, result = []) => {
	if (Array.isArray(node)) {
		for (const item of node) collectGroups(item, result);
		return result;
	}
	if (!node || typeof node !== "object") return result;
	if (
		Array.isArray(node.children) &&
		node.children.length > 0 &&
		typeof node.size === "number" &&
		node.sizes &&
		typeof node.sizes === "object" &&
		node.children.every(
			(c) =>
				c &&
				typeof c === "object" &&
				typeof c.size === "number" &&
				c.sizes &&
				typeof c.sizes === "object"
		)
	) {
		result.push(node);
	}
	for (const key of Object.keys(node)) {
		collectGroups(node[key], result);
	}
	return result;
};

const runWebpack = (config) =>
	new Promise((resolve, reject) => {
		const compiler = webpack(config);
		compiler.run((err, stats) => {
			if (err) {
				compiler.close(() => reject(err));
				return;
			}
			let json;
			try {
				json = stats.toJson({
					all: false,
					modules: true,
					groupModulesByAttributes: true,
					groupModulesByType: false,
					groupModulesByExtension: false,
					groupModulesByPath: false,
					groupModulesByCacheStatus: false,
					groupModulesByLayer: false,
					moduleAssets: true,
					modulesSpace: 10000,
					nestedModules: true,
					dependentModules: true,
					runtimeModules: true,
					orphanModules: true
				});
			} catch (e) {
				compiler.close(() => reject(e));
				return;
			}
			compiler.close((err2) => {
				if (err2) reject(err2);
				else resolve(json);
			});
		});
	});

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeAll(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-moduleGroup-"));
		fs.writeFileSync(path.join(dir, "a.txt"), "a");
		fs.writeFileSync(path.join(dir, "b.txt"), "bbbbbbbbbbbbbbbbbbbb");
		fs.writeFileSync(path.join(dir, "c.txt"), "c".repeat(300));
		fs.writeFileSync(
			path.join(dir, "index.js"),
			'require("./a.txt"); require("./b.txt"); require("./c.txt");'
		);
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const config = () => ({
		mode: "development",
		devtool: false,
		cache: false,
		context: dir,
		entry: "./index.js",
		output: { path: path.join(dir, "dist") },
		module: {
			rules: [{ test: /\.txt$/, type: "asset/resource" }]
		}
	});

	it("produces groups whose size is the sum of the children sizes", async () => {
		const json = await runWebpack(config());
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			const expected = group.children.reduce((acc, c) => acc + c.size, 0);
			expect(group.size).toBe(expected);
		}
	});

	it("sums the per-type sizes of the children by key", async () => {
		const json = await runWebpack(config());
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
		}
	});

	it("groups multiple asset modules together with a positive size", async () => {
		const json = await runWebpack(config());
		const groups = collectGroups(json.modules);
		const assetGroup = groups.find(
			(g) =>
				g.children.length >= 3 &&
				g.children.every((c) => /\.txt$/.test(c.name || ""))
		);
		expect(assetGroup).toBeDefined();
		expect(assetGroup.size).toBeGreaterThan(0);
		expect(Object.keys(assetGroup.sizes).length).toBeGreaterThan(0);
		const total = Object.values(assetGroup.sizes).reduce((a, b) => a + b, 0);
		expect(total).toBe(assetGroup.size);
	});
});
