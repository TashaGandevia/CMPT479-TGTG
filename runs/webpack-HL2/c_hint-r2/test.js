const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const writeFiles = (dir, files) => {
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
};

const compile = (dir) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			devtool: false,
			context: dir,
			entry: "./index.js",
			output: {
				path: path.join(dir, "dist")
			},
			optimization: {
				concatenateModules: false
			}
		});
		compiler.run((err, stats) => {
			if (err) {
				reject(err);
				return;
			}
			compiler.close((err2) => {
				if (err2) {
					reject(err2);
					return;
				}
				resolve(stats);
			});
		});
	});

const baseStatsOptions = {
	all: false,
	modules: true,
	modulesSpace: 1000,
	groupModulesByType: false,
	groupModulesByCacheStatus: false,
	groupModulesByLayer: false,
	groupModulesByPath: false,
	groupModulesByExtension: false
};

describe("groupByFlag (via stats.toJson groupModulesByAttributes)", () => {
	let dir;
	let stats;

	beforeAll(async () => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-groupByFlag-"));
		writeFiles(dir, {
			"index.js": `
try {
	require("./a");
	require("./b");
} catch (e) {}
require("./c");
`,
			"a.js": "module.exports = 'a-module-content';",
			"b.js": "module.exports = 'b-module-content-longer';",
			"c.js": "module.exports = 'c';"
		});
		stats = await compile(dir);
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it("groups modules having the flag into a group with children", () => {
		const json = stats.toJson({
			...baseStatsOptions,
			groupModulesByAttributes: true
		});
		const group = json.modules.find((m) => m.optional === true && m.children);
		expect(group).toBeDefined();
		expect(typeof group.type).toBe("string");
		expect(group.type).toMatch(/optional/i);
		expect(group.optional).toBe(true);
		expect(Array.isArray(group.children)).toBe(true);
		expect(group.children).toHaveLength(2);
		const names = group.children.map((m) => m.name).sort();
		expect(names).toEqual(["./a.js", "./b.js"]);
		for (const child of group.children) {
			expect(child.optional).toBe(true);
		}
	});

	it("does not set filteredChildren on non-excluding groups", () => {
		const json = stats.toJson({
			...baseStatsOptions,
			groupModulesByAttributes: true
		});
		const group = json.modules.find((m) => m.optional === true && m.children);
		expect(group).toBeDefined();
		expect(group.filteredChildren).toBeUndefined();
	});

	it("includes the aggregated size of the children in the group", () => {
		const json = stats.toJson({
			...baseStatsOptions,
			groupModulesByAttributes: true
		});
		const group = json.modules.find((m) => m.optional === true && m.children);
		expect(group).toBeDefined();
		const total = group.children.reduce((sum, m) => sum + m.size, 0);
		expect(group.size).toBe(total);
		expect(group.size).toBeGreaterThan(0);
	});

	it("leaves modules without the flag outside of the group", () => {
		const json = stats.toJson({
			...baseStatsOptions,
			groupModulesByAttributes: true
		});
		const topNames = json.modules.map((m) => m.name);
		expect(topNames).toContain("./index.js");
		expect(topNames).toContain("./c.js");
		expect(topNames).not.toContain("./a.js");
		expect(topNames).not.toContain("./b.js");
	});

	it("does not create flag groups when groupModulesByAttributes is false", () => {
		const json = stats.toJson({
			...baseStatsOptions,
			groupModulesByAttributes: false
		});
		const names = json.modules.map((m) => m.name);
		expect(names).toEqual(
			expect.arrayContaining(["./a.js", "./b.js", "./c.js", "./index.js"])
		);
		expect(json.modules.some((m) => m.children)).toBe(false);
	});
});
