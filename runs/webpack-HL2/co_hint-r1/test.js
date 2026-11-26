const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const createProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-groupByFlag-"));
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const compile = (dir) =>
	new Promise((resolve, reject) => {
		webpack(
			{
				mode: "none",
				context: dir,
				entry: "./index.js",
				target: "node",
				devtool: false,
				output: { path: path.join(dir, "dist") }
			},
			(err, stats) => {
				if (err) return reject(err);
				resolve(stats);
			}
		);
	});

const toJson = (stats, extra = {}) =>
	stats.toJson({
		all: true,
		modulesSpace: 1000,
		groupModulesByAttributes: true,
		groupModulesByCacheStatus: false,
		groupModulesByType: false,
		groupModulesByExtension: false,
		groupModulesByPath: false,
		groupModulesByLayer: false,
		...extra
	});

const cleanup = (dir) => {
	fs.rmSync(dir, { recursive: true, force: true });
};

describe("groupByFlag (via stats.toJson groupModulesByAttributes)", () => {
	it("groups modules with errors into a 'modules with errors' group", async () => {
		const dir = createProject({
			"index.js": 'require("./a"); require("./b");',
			"a.js": 'require("./missing-a");',
			"b.js": 'require("./missing-b");'
		});
		try {
			const stats = await compile(dir);
			const json = toJson(stats);
			const group = json.modules.find((m) => m.type === "modules with errors");
			expect(group).toBeDefined();
			expect(group.errors).toBe(true);
			expect(Array.isArray(group.children)).toBe(true);
			expect(group.children).toHaveLength(2);
			const names = group.children.map((c) => c.name).sort();
			expect(names).toEqual(["./a.js", "./b.js"]);
			expect(group.filteredChildren).toBeUndefined();
			expect(typeof group.size).toBe("number");
			expect(group.size).toBeGreaterThan(0);
			// the entry module (without errors) stays ungrouped
			expect(json.modules.some((m) => m.name === "./index.js")).toBe(true);
		} finally {
			cleanup(dir);
		}
	});

	it("groups optional modules into an 'optional modules' group", async () => {
		const dir = createProject({
			"index.js":
				'try { require("./opt1"); } catch (e) {}\ntry { require("./opt2"); } catch (e) {}',
			"opt1.js": "module.exports = 1;",
			"opt2.js": "module.exports = 2;"
		});
		try {
			const stats = await compile(dir);
			const json = toJson(stats);
			const group = json.modules.find((m) => m.type === "optional modules");
			expect(group).toBeDefined();
			expect(group.optional).toBe(true);
			expect(group.children).toHaveLength(2);
			expect(group.children.map((c) => c.name).sort()).toEqual([
				"./opt1.js",
				"./opt2.js"
			]);
			expect(json.modules.some((m) => m.name === "./index.js")).toBe(true);
		} finally {
			cleanup(dir);
		}
	});

	it("does not create flag groups when groupModulesByAttributes is false", async () => {
		const dir = createProject({
			"index.js": 'require("./a"); require("./b");',
			"a.js": 'require("./missing-a");',
			"b.js": 'require("./missing-b");'
		});
		try {
			const stats = await compile(dir);
			const json = toJson(stats, { groupModulesByAttributes: false });
			const types = json.modules.map((m) => m.type);
			expect(types).not.toContain("modules with errors");
			expect(types).not.toContain("optional modules");
			expect(types).not.toContain("modules with warnings");
			expect(types).not.toContain("modules with assets");
			expect(json.modules.map((m) => m.name)).toEqual(
				expect.arrayContaining(["./a.js", "./b.js", "./index.js"])
			);
		} finally {
			cleanup(dir);
		}
	});

	it("does not create a flag group when no module has the flag", async () => {
		const dir = createProject({
			"index.js": 'require("./a"); require("./b");',
			"a.js": "module.exports = 1;",
			"b.js": "module.exports = 2;"
		});
		try {
			const stats = await compile(dir);
			const json = toJson(stats);
			const types = json.modules.map((m) => m.type);
			expect(types).not.toContain("modules with errors");
			expect(types).not.toContain("optional modules");
			expect(types).not.toContain("modules with warnings");
		} finally {
			cleanup(dir);
		}
	});
});
