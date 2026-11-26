const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const BASE_STATS = {
	modulesSpace: 1000,
	groupModulesByAttributes: true,
	groupModulesByType: false,
	groupModulesByPath: false,
	groupModulesByExtension: false,
	groupModulesByCacheStatus: false,
	groupModulesByLayer: false,
	groupModulesByUsage: false,
	moduleAssets: true,
	nestedModules: false
};

const WARN_LOADER = `module.exports = function (src) {
	this.emitWarning(new Error("test warning"));
	return src;
};`;

const ASSET_LOADER = `module.exports = function (src) {
	this.emitFile(path.basename(this.resourcePath) + ".txt", "content");
	return src;
};`;

let dirs = [];

const run = (files, statsOptions = {}) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "groupByFlag-"));
	dirs.push(dir);
	fs.writeFileSync(path.join(dir, "warn-loader.js"), WARN_LOADER);
	fs.writeFileSync(
		path.join(dir, "asset-loader.js"),
		`const path = require("path");\n${ASSET_LOADER}`
	);
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return new Promise((resolve, reject) => {
		webpack(
			{
				mode: "none",
				context: dir,
				entry: "./index.js",
				output: { path: path.join(dir, "dist") },
				module: {
					rules: [
						{
							test: /warn\d*\.js$/,
							loader: path.join(dir, "warn-loader.js")
						},
						{
							test: /asset\d*\.js$/,
							loader: path.join(dir, "asset-loader.js")
						}
					]
				}
			},
			(err, stats) => {
				if (err) return reject(err);
				try {
					resolve(stats.toJson({ ...BASE_STATS, ...statsOptions }));
				} catch (e) {
					reject(e);
				}
			}
		);
	});
};

const findGroup = (json, flag) =>
	json.modules.find((m) => m[flag] === true && m.type !== "module");

describe("groupByFlag (via groupModulesByAttributes)", () => {
	afterAll(() => {
		for (const dir of dirs) {
			try {
				fs.rmSync(dir, { recursive: true, force: true });
			} catch (_err) {
				// ignore
			}
		}
		dirs = [];
	});

	it("groups modules with errors into a group that keeps children", async () => {
		const json = await run({
			"index.js": 'require("./err1"); require("./err2"); require("./ok");',
			"err1.js": "this is not ( valid js",
			"err2.js": "also not ( valid js",
			"ok.js": "module.exports = 1;"
		});
		const group = findGroup(json, "errors");
		expect(group).toBeDefined();
		expect(typeof group.type).toBe("string");
		expect(group.errors).toBe(true);
		expect(Array.isArray(group.children)).toBe(true);
		expect(group.children).toHaveLength(2);
		expect(group.children.map((c) => c.name).sort()).toEqual([
			"./err1.js",
			"./err2.js"
		]);
		expect(group.filteredChildren).toBeUndefined();
		// moduleGroup contributes size information
		expect(typeof group.size).toBe("number");
		// unflagged modules stay ungrouped
		const names = json.modules.map((m) => m.name);
		expect(names).toContain("./index.js");
		expect(names).toContain("./ok.js");
		expect(names).not.toContain("./err1.js");
	});

	it("groups modules with warnings", async () => {
		const json = await run({
			"index.js": 'require("./warn1"); require("./warn2");',
			"warn1.js": "module.exports = 1;",
			"warn2.js": "module.exports = 2;"
		});
		const group = findGroup(json, "warnings");
		expect(group).toBeDefined();
		expect(group.warnings).toBe(true);
		expect(group.children.map((c) => c.name).sort()).toEqual([
			"./warn1.js",
			"./warn2.js"
		]);
	});

	it("excludes modules with assets: filteredChildren and no children", async () => {
		const json = await run({
			"index.js": 'require("./asset1"); require("./asset2");',
			"asset1.js": "module.exports = 1;",
			"asset2.js": "module.exports = 2;"
		});
		const group = findGroup(json, "assets");
		expect(group).toBeDefined();
		expect(group.assets).toBe(true);
		expect(group.filteredChildren).toBe(2);
		expect(group.children).toBeUndefined();
		const names = json.modules.map((m) => m.name);
		expect(names).not.toContain("./asset1.js");
		expect(names).not.toContain("./asset2.js");
		expect(names).toContain("./index.js");
	});

	it("excludes optional modules: filteredChildren and no children", async () => {
		const json = await run({
			"index.js":
				'try { require("./opt1"); } catch (e) {}\ntry { require("./opt2"); } catch (e) {}',
			"opt1.js": "module.exports = 1;",
			"opt2.js": "module.exports = 2;"
		});
		const group = findGroup(json, "optional");
		expect(group).toBeDefined();
		expect(group.optional).toBe(true);
		expect(group.filteredChildren).toBe(2);
		expect(group.children).toBeUndefined();
		expect(json.modules.map((m) => m.name)).toContain("./index.js");
	});

	it("does not create flag groups when groupModulesByAttributes is false", async () => {
		const json = await run(
			{
				"index.js": 'require("./err1"); require("./err2");',
				"err1.js": "not ( valid",
				"err2.js": "not ( valid too"
			},
			{ groupModulesByAttributes: false }
		);
		expect(findGroup(json, "errors")).toBeUndefined();
		const names = json.modules.map((m) => m.name);
		expect(names).toContain("./err1.js");
		expect(names).toContain("./err2.js");
	});

	it("does not group when no module has the flag", async () => {
		const json = await run({
			"index.js": 'require("./a"); require("./b");',
			"a.js": "module.exports = 1;",
			"b.js": "module.exports = 2;"
		});
		for (const flag of ["errors", "warnings", "assets", "optional"]) {
			expect(findGroup(json, flag)).toBeUndefined();
		}
		const names = json.modules.map((m) => m.name);
		expect(names).toEqual(
			expect.arrayContaining(["./index.js", "./a.js", "./b.js"])
		);
	});
});
