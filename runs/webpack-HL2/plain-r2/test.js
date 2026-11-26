const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const STATS_OPTIONS = {
	all: false,
	modules: true,
	modulesSpace: 1000,
	nestedModules: true,
	groupModulesByAttributes: true,
	groupModulesByCacheStatus: false,
	groupModulesByLayer: false,
	groupModulesByType: false,
	groupModulesByExtension: false,
	groupModulesByPath: false
};

describe("groupByFlag (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-groupByFlag-"));
		fs.writeFileSync(path.join(dir, "a.js"), "module.exports = 'a';");
		fs.writeFileSync(path.join(dir, "b.js"), "module.exports = 'b';");
		fs.writeFileSync(path.join(dir, "c.js"), "module.exports = 'c';");
		fs.writeFileSync(
			path.join(dir, "entry.js"),
			[
				"try { require('./a'); } catch (e) {}",
				"try { require('./b'); } catch (e) {}",
				"try { require('./c'); } catch (e) {}"
			].join("\n")
		);
	});

	afterEach(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const run = (statsOptions) =>
		new Promise((resolve, reject) => {
			webpack(
				{
					mode: "none",
					context: dir,
					entry: "./entry.js",
					output: { path: path.join(dir, "dist") },
					infrastructureLogging: { level: "none" }
				},
				(err, stats) => {
					if (err) return reject(err);
					try {
						resolve(stats.toJson(statsOptions));
					} catch (e) {
						reject(e);
					}
				}
			);
		});

	it("groups modules having the flag into a group with children", async () => {
		const json = await run(STATS_OPTIONS);
		const group = json.modules.find((m) => m.type === "optional modules");
		expect(group).toBeDefined();
		expect(group.optional).toBe(true);
		expect(Array.isArray(group.children)).toBe(true);
		expect(group.children).toHaveLength(3);
		for (const child of group.children) {
			expect(child.optional).toBe(true);
		}
		const names = group.children.map((c) => c.name).sort();
		expect(names).toEqual(["./a.js", "./b.js", "./c.js"]);
	});

	it("includes size information from moduleGroup in the group", async () => {
		const json = await run(STATS_OPTIONS);
		const group = json.modules.find((m) => m.type === "optional modules");
		expect(group).toBeDefined();
		expect(typeof group.size).toBe("number");
		expect(group.size).toBeGreaterThan(0);
		const childrenSize = group.children.reduce((sum, c) => sum + c.size, 0);
		expect(group.size).toBe(childrenSize);
		expect(group.sizes).toBeDefined();
	});

	it("does not put modules without the flag into the group", async () => {
		const json = await run(STATS_OPTIONS);
		const group = json.modules.find((m) => m.type === "optional modules");
		expect(group).toBeDefined();
		const topLevelNames = json.modules
			.filter((m) => m !== group)
			.map((m) => m.name);
		expect(topLevelNames).toContain("./entry.js");
		expect(group.children.map((c) => c.name)).not.toContain("./entry.js");
	});

	it("does not create flag groups when groupModulesByAttributes is false", async () => {
		const json = await run({
			...STATS_OPTIONS,
			groupModulesByAttributes: false
		});
		expect(json.modules.some((m) => m.type === "optional modules")).toBe(false);
		const names = json.modules.map((m) => m.name).sort();
		expect(names).toEqual(["./a.js", "./b.js", "./c.js", "./entry.js"]);
	});

	it("does not create groups for flags that no module has", async () => {
		const json = await run(STATS_OPTIONS);
		expect(json.modules.some((m) => m.type === "modules with errors")).toBe(
			false
		);
		expect(json.modules.some((m) => m.type === "modules with warnings")).toBe(
			false
		);
		expect(json.modules.some((m) => m.type === "modules with assets")).toBe(
			false
		);
	});
});
