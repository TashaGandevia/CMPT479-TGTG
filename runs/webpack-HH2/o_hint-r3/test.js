const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const rmrf = (dir) => {
	try {
		fs.rmSync(dir, { recursive: true, force: true });
	} catch (_err) {
		// ignore
	}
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
					groupModulesByCacheStatus: true,
					groupModulesByType: false,
					groupModulesByPath: false,
					groupModulesByExtension: false,
					groupModulesByLayer: false,
					orphanModules: true,
					dependentModules: true,
					cachedModules: true,
					runtimeModules: true,
					nestedModules: true,
					modulesSpace: Infinity,
					nestedModulesSpace: Infinity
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

const collectGroups = (modules, result = []) => {
	for (const m of modules || []) {
		if (
			typeof m.type === "string" &&
			m.type.startsWith("module:") &&
			Array.isArray(m.children)
		) {
			result.push(m);
		}
		if (Array.isArray(m.children)) collectGroups(m.children, result);
		if (Array.isArray(m.modules)) collectGroups(m.modules, result);
	}
	return result;
};

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	let dir;
	let json;

	beforeAll(async () => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-moduleGroup-"));
		fs.writeFileSync(
			path.join(dir, "index.js"),
			'require("./a.png"); require("./b.png"); require("./c.png"); require("./d.js");\n'
		);
		fs.writeFileSync(path.join(dir, "a.png"), Buffer.alloc(10, 1));
		fs.writeFileSync(path.join(dir, "b.png"), Buffer.alloc(25, 2));
		fs.writeFileSync(path.join(dir, "c.png"), Buffer.alloc(100, 3));
		fs.writeFileSync(path.join(dir, "d.js"), "module.exports = 1;\n");
		json = await runWebpack({
			mode: "none",
			context: dir,
			entry: "./index.js",
			cache: false,
			output: { path: path.join(dir, "dist") },
			module: {
				rules: [{ test: /\.png$/, type: "asset/resource" }]
			}
		});
	});

	afterAll(() => {
		if (dir) rmrf(dir);
	});

	it("produces at least one attribute group with children", () => {
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
	});

	it("group size equals the sum of children sizes", () => {
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			const expected = group.children.reduce((acc, c) => acc + c.size, 0);
			expect(typeof group.size).toBe("number");
			expect(group.size).toBe(expected);
		}
	});

	it("group sizes per source type equal the sum of children's sizes", () => {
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

	it("group total size is positive when children are non-empty", () => {
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			if (group.children.length > 0) {
				expect(group.size).toBeGreaterThan(0);
				expect(Object.keys(group.sizes).length).toBeGreaterThan(0);
			}
		}
	});
});
