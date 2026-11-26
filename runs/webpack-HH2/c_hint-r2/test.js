const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const runWebpack = (config, statsOptions) =>
	new Promise((resolve, reject) => {
		const compiler = webpack(config);
		compiler.run((err, stats) => {
			if (err) {
				return compiler.close(() => reject(err));
			}
			let json;
			try {
				json = statsOptions.map((o) => stats.toJson(o));
			} catch (e) {
				return compiler.close(() => reject(e));
			}
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(json);
			});
		});
	});

const collectGroups = (modules, acc = []) => {
	for (const m of modules || []) {
		if (Array.isArray(m.children)) {
			acc.push(m);
			collectGroups(m.children, acc);
		}
		if (Array.isArray(m.modules)) {
			collectGroups(m.modules, acc);
		}
	}
	return acc;
};

const sumSizes = (items) => {
	let size = 0;
	const sizes = {};
	for (const i of items) {
		size += i.size;
		for (const k of Object.keys(i.sizes || {})) {
			sizes[k] = (sizes[k] || 0) + i.sizes[k];
		}
	}
	return { size, sizes };
};

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	let dir;
	let outDir;
	let results;

	beforeAll(async () => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-modgroup-"));
		outDir = path.join(dir, "dist");
		fs.writeFileSync(
			path.join(dir, "index.js"),
			"require('./a');\nrequire('./b');\nrequire('./c');\n"
		);
		fs.writeFileSync(path.join(dir, "a.js"), "module.exports = 'a';\n");
		fs.writeFileSync(
			path.join(dir, "b.js"),
			"module.exports = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';\n"
		);
		fs.writeFileSync(
			path.join(dir, "c.js"),
			"module.exports = " + JSON.stringify("c".repeat(200)) + ";\n"
		);
		const base = {
			all: false,
			modules: true,
			modulesSpace: 10000,
			nestedModules: true,
			nestedModulesSpace: 10000,
			groupModulesByPath: false,
			groupModulesByExtension: false,
			groupModulesByType: false,
			groupModulesByCacheStatus: false,
			groupModulesByLayer: false
		};
		results = await runWebpack(
			{
				mode: "none",
				context: dir,
				entry: "./index.js",
				output: { path: outDir },
				optimization: { concatenateModules: false }
			},
			[
				{ ...base, groupModulesByAttributes: true },
				{ ...base, groupModulesByAttributes: false }
			]
		);
	});

	afterAll(() => {
		if (dir) fs.rmSync(dir, { recursive: true, force: true });
	});

	it("creates at least one module group when grouping by attributes", () => {
		const groups = collectGroups(results[0].modules);
		expect(groups.length).toBeGreaterThan(0);
	});

	it("sums size of children in each group", () => {
		const groups = collectGroups(results[0].modules);
		for (const g of groups) {
			expect(g.size).toBe(sumSizes(g.children).size);
			expect(g.size).toBeGreaterThan(0);
		}
	});

	it("sums per-type sizes of children in each group", () => {
		const groups = collectGroups(results[0].modules);
		for (const g of groups) {
			expect(g.sizes).toEqual(sumSizes(g.children).sizes);
			expect(typeof g.sizes).toBe("object");
		}
	});

	it("keeps the total size equal to the ungrouped total", () => {
		const grouped = sumSizes(results[0].modules);
		const flat = sumSizes(results[1].modules);
		expect(flat.size).toBeGreaterThan(0);
		expect(grouped.size).toBe(flat.size);
		expect(grouped.sizes).toEqual(flat.sizes);
	});

	it("includes all four modules in a group covering their sizes", () => {
		const flat = sumSizes(results[1].modules);
		const groups = collectGroups(results[0].modules);
		const biggest = groups.reduce((a, b) => (b.size > a.size ? b : a), {
			size: 0
		});
		expect(biggest.size).toBe(flat.size);
		expect(biggest.sizes.javascript).toBe(flat.sizes.javascript);
	});
});
