const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const run = (compiler) =>
	new Promise((resolve, reject) => {
		compiler.run((err, stats) => {
			if (err) return reject(err);
			resolve(stats);
		});
	});

const close = (compiler) =>
	new Promise((resolve) => {
		compiler.close(() => resolve());
	});

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-modulegroup-"));
		fs.writeFileSync(
			path.join(dir, "index.js"),
			"require('./a'); require('./b'); require('./c'); require('./d');\n"
		);
		fs.writeFileSync(
			path.join(dir, "a.js"),
			"module.exports = 'aaaaaaaaaaaaaaaaaaaa';\n"
		);
		fs.writeFileSync(path.join(dir, "b.js"), "module.exports = 'bb';\n");
		fs.writeFileSync(
			path.join(dir, "c.js"),
			"module.exports = { c: 'cccccccccccccccccccccccccccccccccccc' };\n"
		);
		fs.writeFileSync(
			path.join(dir, "d.js"),
			"module.exports = function d() { return 1 + 2 + 3; };\n"
		);
	});

	afterEach(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const getJson = async (statsOptions = {}) => {
		const compiler = webpack({
			mode: "none",
			context: dir,
			entry: "./index.js",
			cache: false,
			output: { path: path.join(dir, "dist") },
			infrastructureLogging: { level: "none" }
		});
		try {
			const stats = await run(compiler);
			return stats.toJson({
				all: false,
				modules: true,
				orphanModules: true,
				dependentModules: true,
				modulesSpace: 1000,
				groupModulesByAttributes: true,
				groupModulesByCacheStatus: false,
				groupModulesByExtension: false,
				groupModulesByPath: false,
				groupModulesByType: false,
				groupModulesByLayer: false,
				...statsOptions
			});
		} finally {
			await close(compiler);
		}
	};

	it("creates groups whose size is the sum of children sizes", async () => {
		const json = await getJson();
		const groups = json.modules.filter(
			(m) => Array.isArray(m.children) && m.children.length > 0
		);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			const expectedSize = group.children.reduce((a, c) => a + c.size, 0);
			expect(group.size).toBe(expectedSize);
			expect(group.size).toBeGreaterThan(0);
		}
	});

	it("aggregates the sizes per key across children", async () => {
		const json = await getJson();
		const groups = json.modules.filter(
			(m) => Array.isArray(m.children) && m.children.length > 0
		);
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

	it("group size equals the sum of its sizes entries", async () => {
		const json = await getJson();
		const groups = json.modules.filter(
			(m) => Array.isArray(m.children) && m.children.length > 0
		);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			const total = Object.keys(group.sizes).reduce(
				(a, k) => a + group.sizes[k],
				0
			);
			expect(group.size).toBe(total);
		}
	});

	it("covers all modules in the built group", async () => {
		const json = await getJson();
		const built = json.modules.find((m) => m.type === "built modules");
		expect(built).toBeDefined();
		expect(built.children.length).toBeGreaterThanOrEqual(2);
		const sum = built.children.reduce((a, c) => a + c.size, 0);
		expect(built.size).toBe(sum);
	});
});
