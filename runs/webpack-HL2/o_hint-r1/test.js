const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const write = (dir, name, content) =>
	fs.writeFileSync(path.join(dir, name), content);

const runWebpack = (dir) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			context: dir,
			entry: "./index.js",
			output: { path: path.join(dir, "dist") },
			infrastructureLogging: { level: "none" }
		});
		compiler.run((err, stats) => {
			if (err) return reject(err);
			const json = (opts) => stats.toJson(opts);
			compiler.close((err2) => {
				if (err2) return reject(err2);
				resolve(json);
			});
		});
	});

const collectGroups = (modules, result = []) => {
	for (const m of modules || []) {
		if (m.children && m.type && /modules/.test(m.type)) {
			result.push(m);
		}
		if (m.children) collectGroups(m.children, result);
		if (m.modules) collectGroups(m.modules, result);
	}
	return result;
};

const baseOptions = {
	all: false,
	modules: true,
	modulesSpace: 1000,
	nestedModules: true,
	groupModulesByCacheStatus: false,
	groupModulesByType: false,
	groupModulesByPath: false,
	groupModulesByExtension: false,
	groupModulesByLayer: false,
	groupModulesByUsage: false
};

describe("groupByFlag (via stats.toJson groupModulesByAttributes)", () => {
	let dir;
	let toJson;

	beforeAll(async () => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-groupbyflag-"));
		write(
			dir,
			"index.js",
			[
				'require("./a");',
				'require("./b");',
				'require("./c");',
				'try { require("./opt1"); } catch (e) {}',
				'try { require("./opt2"); } catch (e) {}',
				'require("./bad1");',
				'require("./bad2");'
			].join("\n")
		);
		write(dir, "a.js", "module.exports = 'a';");
		write(dir, "b.js", "module.exports = 'b';");
		write(dir, "c.js", "module.exports = 'c';");
		write(dir, "opt1.js", "module.exports = 'opt1';");
		write(dir, "opt2.js", "module.exports = 'opt2';");
		write(dir, "bad1.js", "this is !!! not valid javascript 1");
		write(dir, "bad2.js", "this is !!! not valid javascript 2");
		toJson = await runWebpack(dir);
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it("does not create flag groups when groupModulesByAttributes is false", () => {
		const json = toJson({ ...baseOptions, groupModulesByAttributes: false });
		const types = collectGroups(json.modules).map((g) => g.type);
		expect(types).not.toContain("modules with errors");
		expect(types).not.toContain("modules with warnings");
		expect(types).not.toContain("optional modules");
	});

	it("groups modules with errors into a group flagged errors: true", () => {
		const json = toJson({ ...baseOptions, groupModulesByAttributes: true });
		const groups = collectGroups(json.modules);
		const group = groups.find((g) => g.type === "modules with errors");
		expect(group).toBeDefined();
		expect(group.errors).toBe(true);
		expect(Array.isArray(group.children)).toBe(true);
		expect(group.children).toHaveLength(2);
		for (const child of group.children) {
			expect(child.errors).toBeGreaterThan(0);
			expect(child.name).toMatch(/bad[12]\.js/);
		}
	});

	it("includes aggregated size information in the group (moduleGroup)", () => {
		const json = toJson({ ...baseOptions, groupModulesByAttributes: true });
		const group = collectGroups(json.modules).find(
			(g) => g.type === "modules with errors"
		);
		expect(group).toBeDefined();
		expect(typeof group.size).toBe("number");
		const sum = group.children.reduce((acc, c) => acc + (c.size || 0), 0);
		expect(group.size).toBe(sum);
	});

	it("does not place modules without the flag into the errors group", () => {
		const json = toJson({ ...baseOptions, groupModulesByAttributes: true });
		const group = collectGroups(json.modules).find(
			(g) => g.type === "modules with errors"
		);
		expect(group).toBeDefined();
		const names = group.children.map((c) => c.name).join(",");
		expect(names).not.toMatch(/index\.js|\/a\.js|\/b\.js|opt1|opt2/);
	});

	it("uses a non-excluding group (children present, no filteredChildren)", () => {
		const json = toJson({ ...baseOptions, groupModulesByAttributes: true });
		const groups = collectGroups(json.modules).filter((g) =>
			[
				"modules with errors",
				"modules with warnings",
				"modules with assets",
				"optional modules"
			].includes(g.type)
		);
		expect(groups.length).toBeGreaterThan(0);
		for (const g of groups) {
			expect(g.children).toBeDefined();
			expect(g.filteredChildren).toBeUndefined();
		}
	});

	it("keeps ungrouped modules available in the output", () => {
		const json = toJson({ ...baseOptions, groupModulesByAttributes: true });
		const all = [];
		const walk = (mods) => {
			for (const m of mods || []) {
				if (m.name) all.push(m.name);
				walk(m.children);
				walk(m.modules);
			}
		};
		walk(json.modules);
		const joined = all.join("\n");
		expect(joined).toMatch(/index\.js/);
		expect(joined).toMatch(/bad1\.js/);
		expect(joined).toMatch(/bad2\.js/);
	});
});
