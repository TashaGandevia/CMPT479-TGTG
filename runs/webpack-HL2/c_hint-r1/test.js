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

const compile = (dir, statsOptions) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			context: dir,
			entry: "./index.js",
			devtool: false,
			output: { path: path.join(dir, "dist") }
		});
		compiler.run((err, stats) => {
			if (err) return reject(err);
			let json;
			try {
				json = stats.toJson(statsOptions);
			} catch (e) {
				return compiler.close(() => reject(e));
			}
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(json);
			});
		});
	});

const baseStats = {
	all: false,
	modules: true,
	modulesSpace: 1000,
	groupModulesByCacheStatus: false,
	groupModulesByLayer: false,
	groupModulesByType: false,
	groupModulesByPath: false,
	groupModulesByExtension: false
};

const cleanup = (dir) => {
	fs.rmSync(dir, { recursive: true, force: true });
};

describe("groupByFlag (via groupModulesByAttributes)", () => {
	it("groups optional modules into an 'optional modules' group", async () => {
		const dir = createProject({
			"index.js": [
				'try { require("./opt1"); } catch (e) {}',
				'try { require("./opt2"); } catch (e) {}',
				'require("./normal");'
			].join("\n"),
			"opt1.js": "module.exports = 1;",
			"opt2.js": "module.exports = 2;",
			"normal.js": "module.exports = 3;"
		});
		try {
			const json = await compile(dir, {
				...baseStats,
				groupModulesByAttributes: true
			});
			const group = json.modules.find((m) => m.type === "optional modules");
			expect(group).toBeDefined();
			expect(group.optional).toBe(true);
			expect(Array.isArray(group.children)).toBe(true);
			expect(group.children).toHaveLength(2);
			expect(group.children.map((c) => c.name).sort()).toEqual([
				"./opt1.js",
				"./opt2.js"
			]);
			for (const child of group.children) {
				expect(child.optional).toBe(true);
			}
			// group includes aggregated size of children
			const sum = group.children.reduce((acc, c) => acc + c.size, 0);
			expect(group.size).toBe(sum);
			expect(group.size).toBeGreaterThan(0);
			// non-optional modules are not part of the group
			const topNames = json.modules.map((m) => m.name);
			expect(topNames).toContain("./index.js");
			expect(topNames).toContain("./normal.js");
			expect(topNames).not.toContain("./opt1.js");
		} finally {
			cleanup(dir);
		}
	});

	it("does not create flag groups when groupModulesByAttributes is disabled", async () => {
		const dir = createProject({
			"index.js": [
				'try { require("./opt1"); } catch (e) {}',
				'try { require("./opt2"); } catch (e) {}'
			].join("\n"),
			"opt1.js": "module.exports = 1;",
			"opt2.js": "module.exports = 2;"
		});
		try {
			const json = await compile(dir, {
				...baseStats,
				groupModulesByAttributes: false
			});
			expect(json.modules.some((m) => m.type === "optional modules")).toBe(
				false
			);
			const names = json.modules.map((m) => m.name);
			expect(names).toContain("./opt1.js");
			expect(names).toContain("./opt2.js");
		} finally {
			cleanup(dir);
		}
	});

	it("groups modules with warnings into a 'modules with warnings' group", async () => {
		const dir = createProject({
			"index.js": 'require("./w1"); require("./w2"); require("./ok");',
			"w1.js": "module.exports = function (x) { return require(x); };",
			"w2.js": "module.exports = function (x) { return require(x); };",
			"ok.js": "module.exports = 1;"
		});
		try {
			const json = await compile(dir, {
				...baseStats,
				groupModulesByAttributes: true
			});
			const group = json.modules.find((m) => m.type === "modules with warnings");
			expect(group).toBeDefined();
			expect(group.warnings).toBe(true);
			expect(group.children).toHaveLength(2);
			expect(group.children.map((c) => c.name).sort()).toEqual([
				"./w1.js",
				"./w2.js"
			]);
			const sum = group.children.reduce((acc, c) => acc + c.size, 0);
			expect(group.size).toBe(sum);
			expect(json.modules.map((m) => m.name)).toContain("./ok.js");
		} finally {
			cleanup(dir);
		}
	});

	it("does not group modules lacking the flag", async () => {
		const dir = createProject({
			"index.js": 'require("./a"); require("./b");',
			"a.js": "module.exports = 1;",
			"b.js": "module.exports = 2;"
		});
		try {
			const json = await compile(dir, {
				...baseStats,
				groupModulesByAttributes: true
			});
			const types = json.modules.map((m) => m.type);
			expect(types).not.toContain("optional modules");
			expect(types).not.toContain("modules with warnings");
			expect(types).not.toContain("modules with errors");
			const names = json.modules.map((m) => m.name);
			expect(names).toEqual(
				expect.arrayContaining(["./index.js", "./a.js", "./b.js"])
			);
		} finally {
			cleanup(dir);
		}
	});
});
