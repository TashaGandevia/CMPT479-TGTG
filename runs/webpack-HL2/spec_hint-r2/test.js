const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const runWebpack = (options) =>
	new Promise((resolve, reject) => {
		const compiler = webpack(options);
		compiler.run((err, stats) => {
			if (err) {
				compiler.close(() => reject(err));
				return;
			}
			const result = { compiler, stats };
			compiler.close((err2) => {
				if (err2) reject(err2);
				else resolve(result);
			});
		});
	});

const collect = (modules, predicate, acc = []) => {
	for (const m of modules || []) {
		if (predicate(m)) acc.push(m);
		if (m.children) collect(m.children, predicate, acc);
		if (m.modules) collect(m.modules, predicate, acc);
	}
	return acc;
};

describe("groupByFlag (via stats.toJson groupModulesByAttributes)", () => {
	let dir;
	let outDir;
	let result;

	const baseStats = {
		modulesSpace: 1000,
		groupModulesByCacheStatus: false,
		groupModulesByLayer: false,
		groupModulesByType: false,
		groupModulesByPath: false,
		groupModulesByExtension: false
	};

	beforeAll(async () => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-groupbyflag-"));
		outDir = path.join(dir, "dist");
		fs.writeFileSync(
			path.join(dir, "index.js"),
			[
				'try { require("./a"); } catch (e) {}',
				'try { require("./b"); } catch (e) {}',
				'try { require("./c"); } catch (e) {}'
			].join("\n")
		);
		fs.writeFileSync(path.join(dir, "a.js"), "module.exports = 'a';");
		fs.writeFileSync(path.join(dir, "b.js"), "module.exports = 'b';");
		fs.writeFileSync(path.join(dir, "c.js"), "module.exports = 'c';");
		result = await runWebpack({
			mode: "development",
			devtool: false,
			context: dir,
			entry: "./index.js",
			output: { path: outDir }
		});
	});

	afterAll(() => {
		if (dir) fs.rmSync(dir, { recursive: true, force: true });
	});

	it("compiles without errors", () => {
		expect(result.stats.hasErrors()).toBe(false);
	});

	it("groups optional modules into a group with children when enabled", () => {
		const json = result.stats.toJson({
			...baseStats,
			groupModulesByAttributes: true
		});
		const groups = collect(
			json.modules,
			(m) => m.optional === true && Array.isArray(m.children)
		);
		expect(groups.length).toBeGreaterThan(0);
		const group = groups[0];
		expect(group.type).toBe("optional modules");
		expect(group.optional).toBe(true);
		expect(group.children.length).toBeGreaterThanOrEqual(2);
		expect(typeof group.size).toBe("number");
		expect(group.size).toBeGreaterThan(0);
		// non-exclude groups do not report filteredChildren
		expect(group.filteredChildren).toBeUndefined();
	});

	it("group size accounts for children sizes", () => {
		const json = result.stats.toJson({
			...baseStats,
			groupModulesByAttributes: true
		});
		const group = collect(
			json.modules,
			(m) => m.optional === true && Array.isArray(m.children)
		)[0];
		expect(group).toBeDefined();
		const sum = group.children.reduce((s, c) => s + (c.size || 0), 0);
		expect(group.size).toBe(sum);
	});

	it("does not create flag groups when groupModulesByAttributes is false", () => {
		const json = result.stats.toJson({
			...baseStats,
			groupModulesByAttributes: false
		});
		const groups = collect(
			json.modules,
			(m) => m.type === "optional modules"
		);
		expect(groups).toHaveLength(0);
	});

	it("keeps the entry module outside of the optional group", () => {
		const json = result.stats.toJson({
			...baseStats,
			groupModulesByAttributes: true
		});
		const all = collect(json.modules, (m) => typeof m.name === "string");
		const entry = all.find((m) => m.name === "./index.js");
		expect(entry).toBeDefined();
		expect(entry.optional).not.toBe(true);
	});
});
