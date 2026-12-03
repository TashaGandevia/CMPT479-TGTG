const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const runWebpack = (config) =>
	new Promise((resolve, reject) => {
		const compiler = webpack(config);
		compiler.run((err, stats) => {
			if (err) {
				compiler.close(() => reject(err));
				return;
			}
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(stats);
			});
		});
	});

const collectGroups = (modules, type, acc = []) => {
	for (const m of modules || []) {
		if (m.type === type) acc.push(m);
		if (m.children) collectGroups(m.children, type, acc);
		if (m.modules) collectGroups(m.modules, type, acc);
	}
	return acc;
};

describe("groupByFlag (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeAll(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-groupbyflag-"));
		fs.writeFileSync(
			path.join(dir, "index.js"),
			'try { require("./opt1"); require("./opt2"); } catch (e) {}\n'
		);
		fs.writeFileSync(path.join(dir, "opt1.js"), "module.exports = 1;\n");
		fs.writeFileSync(path.join(dir, "opt2.js"), "module.exports = 2;\n");
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const statsOptions = (groupModulesByAttributes) => ({
		modules: true,
		modulesSpace: 1000,
		groupModulesByAttributes,
		groupModulesByCacheStatus: false,
		groupModulesByPath: false,
		groupModulesByExtension: false,
		groupModulesByType: false,
		groupModulesByLayer: false
	});

	const build = () =>
		runWebpack({
			mode: "none",
			context: dir,
			entry: "./index.js",
			target: "node",
			output: { path: path.join(dir, "dist") },
			cache: false
		});

	it("creates a group for modules sharing a truthy flag", async () => {
		const stats = await build();
		const json = stats.toJson(statsOptions(true));
		const groups = collectGroups(json.modules, "optional modules");
		expect(groups.length).toBe(1);
		const group = groups[0];
		expect(group.optional).toBe(true);
		expect(Array.isArray(group.children)).toBe(true);
		expect(group.children.length).toBe(2);
		const names = group.children.map((c) => c.name).sort();
		expect(names).toEqual(["./opt1.js", "./opt2.js"]);
	});

	it("includes aggregated size information from moduleGroup", async () => {
		const stats = await build();
		const json = stats.toJson(statsOptions(true));
		const [group] = collectGroups(json.modules, "optional modules");
		expect(group).toBeDefined();
		expect(typeof group.size).toBe("number");
		const total = group.children.reduce((sum, c) => sum + c.size, 0);
		expect(group.size).toBe(total);
	});

	it("does not put the non-flagged entry module into the group", async () => {
		const stats = await build();
		const json = stats.toJson(statsOptions(true));
		const [group] = collectGroups(json.modules, "optional modules");
		expect(group.children.map((c) => c.name)).not.toContain("./index.js");
		const topLevelNames = json.modules.map((m) => m.name);
		expect(topLevelNames).toContain("./index.js");
	});

	it("does not create flag groups when groupModulesByAttributes is false", async () => {
		const stats = await build();
		const json = stats.toJson(statsOptions(false));
		const groups = collectGroups(json.modules, "optional modules");
		expect(groups.length).toBe(0);
		const names = json.modules.map((m) => m.name);
		expect(names).toEqual(
			expect.arrayContaining(["./index.js", "./opt1.js", "./opt2.js"])
		);
	});
});
