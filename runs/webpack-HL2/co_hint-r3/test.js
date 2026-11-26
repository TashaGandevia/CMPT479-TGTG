const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const run = (config) =>
	new Promise((resolve, reject) => {
		const compiler = webpack(config);
		compiler.run((err, stats) => {
			if (err) {
				compiler.close(() => reject(err));
				return;
			}
			compiler.close((err2) => {
				if (err2) reject(err2);
				else resolve(stats);
			});
		});
	});

describe("groupByFlag (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeAll(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-groupbyflag-"));
		fs.writeFileSync(
			path.join(dir, "entry.js"),
			[
				'require("./bad1");',
				'require("./bad2");',
				'require("./bad3");',
				'require("./ok1");',
				'require("./ok2");'
			].join("\n")
		);
		for (const n of ["bad1", "bad2", "bad3"]) {
			fs.writeFileSync(path.join(dir, `${n}.js`), "const = ;\n");
		}
		for (const n of ["ok1", "ok2"]) {
			fs.writeFileSync(path.join(dir, `${n}.js`), `module.exports = "${n}";\n`);
		}
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const build = () =>
		run({
			mode: "none",
			context: dir,
			entry: "./entry.js",
			devtool: false,
			target: "node",
			output: { path: path.join(dir, "dist") }
		});

	const baseStatsOptions = {
		all: false,
		modules: true,
		modulesSpace: 1000,
		groupModulesByType: false,
		groupModulesByPath: false,
		groupModulesByExtension: false,
		groupModulesByCacheStatus: false,
		groupModulesByLayer: false,
		groupModulesByUsage: false
	};

	it("groups modules having errors when groupModulesByAttributes is true", async () => {
		const stats = await build();
		const json = stats.toJson({
			...baseStatsOptions,
			groupModulesByAttributes: true
		});
		const group = json.modules.find((m) => m.type === "modules with errors");
		expect(group).toBeDefined();
		expect(group.errors).toBe(true);
		expect(Array.isArray(group.children)).toBe(true);
		expect(group.children).toHaveLength(3);
		expect(group.filteredChildren).toBeUndefined();
		for (const child of group.children) {
			expect(child.name).toMatch(/bad[123]\.js$/);
			expect(child.errors).toBeGreaterThan(0);
		}
	});

	it("includes size information from moduleGroup in the group", async () => {
		const stats = await build();
		const json = stats.toJson({
			...baseStatsOptions,
			groupModulesByAttributes: true
		});
		const group = json.modules.find((m) => m.type === "modules with errors");
		expect(group).toBeDefined();
		expect(typeof group.size).toBe("number");
		expect(group.size).toBe(
			group.children.reduce((sum, c) => sum + c.size, 0)
		);
	});

	it("keeps modules without the flag outside of the group", async () => {
		const stats = await build();
		const json = stats.toJson({
			...baseStatsOptions,
			groupModulesByAttributes: true
		});
		const topNames = json.modules.map((m) => m.name).filter(Boolean);
		expect(topNames.some((n) => /ok1\.js$/.test(n))).toBe(true);
		expect(topNames.some((n) => /ok2\.js$/.test(n))).toBe(true);
		expect(topNames.some((n) => /bad\d\.js$/.test(n))).toBe(false);
		const group = json.modules.find((m) => m.type === "modules with errors");
		expect(group.children.some((c) => /ok\d\.js$/.test(c.name))).toBe(false);
	});

	it("does not create flag groups when groupModulesByAttributes is false", async () => {
		const stats = await build();
		const json = stats.toJson({
			...baseStatsOptions,
			groupModulesByAttributes: false
		});
		expect(
			json.modules.find((m) => m.type === "modules with errors")
		).toBeUndefined();
		const names = json.modules.map((m) => m.name).filter(Boolean);
		expect(names.filter((n) => /bad\d\.js$/.test(n))).toHaveLength(3);
	});
});
