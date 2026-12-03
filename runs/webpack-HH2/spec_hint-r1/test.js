const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const collectGroups = (modules, result = []) => {
	for (const m of modules || []) {
		if (m.type === "modules by attribute") {
			result.push(m);
		}
		if (m.modules) collectGroups(m.modules, result);
	}
	return result;
};

const sumSizes = (children) => {
	let size = 0;
	const sizes = {};
	for (const c of children) {
		size += c.size;
		for (const key of Object.keys(c.sizes || {})) {
			sizes[key] = (sizes[key] || 0) + c.sizes[key];
		}
	}
	return { size, sizes };
};

const runBuild = (dir, extra = {}) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			context: dir,
			devtool: false,
			entry: "./index.js",
			output: { path: path.join(dir, "dist") },
			module: {
				rules: [{ test: /\.dat$/, type: "asset/resource" }]
			},
			...extra
		});
		compiler.run((err, stats) => {
			if (err) return reject(err);
			const json = stats.toJson({
				all: false,
				modules: true,
				groupModulesByAttributes: true,
				modulesSpace: 1000,
				nestedModules: true
			});
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(json);
			});
		});
	});

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeAll(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-moduleGroup-"));
		fs.writeFileSync(
			path.join(dir, "index.js"),
			'require("./a");require("./b");require("./c");require("./d.json");require("./e.dat");'
		);
		fs.writeFileSync(path.join(dir, "a.js"), 'module.exports = "a";');
		fs.writeFileSync(
			path.join(dir, "b.js"),
			'module.exports = "bbbbbbbbbbbbbbbb";'
		);
		fs.writeFileSync(
			path.join(dir, "c.js"),
			'module.exports = "cc" + "cc" + "cc";'
		);
		fs.writeFileSync(path.join(dir, "d.json"), '{"hello":"world"}');
		fs.writeFileSync(path.join(dir, "e.dat"), "some data");
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it("produces groups with size and sizes", async () => {
		const json = await runBuild(dir);
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			expect(typeof group.size).toBe("number");
			expect(group.size).toBeGreaterThan(0);
			expect(typeof group.sizes).toBe("object");
			expect(group.sizes).not.toBeNull();
		}
	});

	it("group size equals the sum of the children sizes", async () => {
		const json = await runBuild(dir);
		const groups = collectGroups(json.modules).filter(
			(g) => Array.isArray(g.modules) && g.modules.length > 0
		);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			const expected = sumSizes(group.modules);
			expect(group.size).toBe(expected.size);
		}
	});

	it("group sizes per source type equals the sum over children", async () => {
		const json = await runBuild(dir);
		const groups = collectGroups(json.modules).filter(
			(g) => Array.isArray(g.modules) && g.modules.length > 0
		);
		expect(groups.length).toBeGreaterThan(0);
		for (const group of groups) {
			const expected = sumSizes(group.modules);
			expect(group.sizes).toEqual(expected.sizes);
			expect(Object.keys(group.sizes).length).toBeGreaterThan(0);
		}
	});

	it("merges size keys from different module types", async () => {
		const json = await runBuild(dir);
		const groups = collectGroups(json.modules).filter(
			(g) => Array.isArray(g.modules) && g.modules.length > 1
		);
		expect(groups.length).toBeGreaterThan(0);
		const keys = new Set();
		for (const group of groups) {
			for (const key of Object.keys(group.sizes)) keys.add(key);
			for (const child of group.modules) {
				for (const key of Object.keys(child.sizes || {})) {
					expect(group.sizes[key]).toBeGreaterThanOrEqual(child.sizes[key]);
				}
			}
		}
		expect(keys.has("javascript")).toBe(true);
	});
});
