const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const runWebpack = (context, statsOptions) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			context,
			mode: "development",
			devtool: false,
			entry: "./index.js",
			output: {
				path: path.join(context, "dist")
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
			let json;
			try {
				json = stats.toJson(statsOptions);
			} catch (e) {
				compiler.close(() => reject(e));
				return;
			}
			compiler.close((err2) => {
				if (err2) reject(err2);
				else resolve(json);
			});
		});
	});

const baseStatsOptions = {
	all: false,
	modules: true,
	modulesSpace: 1000,
	groupModulesByCacheStatus: false,
	groupModulesByLayer: false,
	groupModulesByType: false,
	groupModulesByPath: false,
	groupModulesByExtension: false
};

describe("groupByFlag (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeAll(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-groupByFlag-"));
		fs.writeFileSync(
			path.join(dir, "index.js"),
			[
				'require("./a");',
				"try {",
				'\trequire("./o1");',
				'\trequire("./o2");',
				'\trequire("./o3");',
				"} catch (e) {}"
			].join("\n")
		);
		fs.writeFileSync(path.join(dir, "a.js"), "module.exports = 'a';");
		for (const n of ["o1", "o2", "o3"]) {
			fs.writeFileSync(path.join(dir, `${n}.js`), `module.exports = '${n}';`);
		}
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const findGroup = (json) =>
		json.modules.find((m) => m.type !== "module" && m.optional === true);

	it("creates a group flagged with the attribute for modules having the flag", async () => {
		const json = await runWebpack(dir, {
			...baseStatsOptions,
			groupModulesByAttributes: true
		});
		const group = findGroup(json);
		expect(group).toBeDefined();
		expect(typeof group.type).toBe("string");
		expect(group.optional).toBe(true);
	});

	it("includes the flagged modules (as children or as a filtered count)", async () => {
		const json = await runWebpack(dir, {
			...baseStatsOptions,
			groupModulesByAttributes: true
		});
		const group = findGroup(json);
		expect(group).toBeDefined();
		if (group.children) {
			expect(group.children).toHaveLength(3);
			const names = group.children.map((c) => c.name).join(" ");
			expect(names).toContain("o1.js");
			expect(names).toContain("o2.js");
			expect(names).toContain("o3.js");
			for (const child of group.children) {
				expect(child.optional).toBe(true);
			}
		} else {
			expect(group.filteredChildren).toBe(3);
		}
	});

	it("does not put unflagged modules into the group", async () => {
		const json = await runWebpack(dir, {
			...baseStatsOptions,
			groupModulesByAttributes: true
		});
		const group = findGroup(json);
		expect(group).toBeDefined();
		if (group.children) {
			const names = group.children.map((c) => c.name).join(" ");
			expect(names).not.toContain("a.js");
			expect(names).not.toContain("index.js");
		}
		// non-optional modules remain at top level
		const topNames = json.modules.map((m) => m.name).join(" ");
		expect(topNames).toContain("a.js");
		expect(topNames).toContain("index.js");
	});

	it("aggregates the size of grouped modules into the group", async () => {
		const json = await runWebpack(dir, {
			...baseStatsOptions,
			groupModulesByAttributes: true
		});
		const group = findGroup(json);
		expect(group).toBeDefined();
		expect(typeof group.size).toBe("number");
		expect(group.size).toBeGreaterThan(0);
		if (group.children) {
			const sum = group.children.reduce((acc, c) => acc + c.size, 0);
			expect(group.size).toBe(sum);
		}
	});

	it("does not create flag groups when groupModulesByAttributes is disabled", async () => {
		const json = await runWebpack(dir, {
			...baseStatsOptions,
			groupModulesByAttributes: false
		});
		expect(json.modules.length).toBeGreaterThanOrEqual(5);
		for (const m of json.modules) {
			expect(m.type).toBe("module");
		}
	});

	it("does not create a group for a flag no module has", async () => {
		const json = await runWebpack(dir, {
			...baseStatsOptions,
			groupModulesByAttributes: true
		});
		// no module in this fixture has errors
		const errorGroup = json.modules.find(
			(m) => m.type !== "module" && m.errors === true
		);
		expect(errorGroup).toBeUndefined();
	});
});
