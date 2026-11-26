const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const runWebpack = (config, statsOptions) =>
	new Promise((resolve, reject) => {
		const compiler = webpack(config);
		compiler.run((err, stats) => {
			if (err) {
				compiler.close(() => reject(err));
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

const collectModules = (modules, acc = []) => {
	for (const m of modules || []) {
		acc.push(m);
		if (m.children) collectModules(m.children, acc);
	}
	return acc;
};

describe("groupByFlag (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeAll(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-groupByFlag-"));
		fs.writeFileSync(path.join(dir, "a.js"), "module.exports = 'a';\n");
		fs.writeFileSync(path.join(dir, "b.js"), "module.exports = 'b';\n");
		fs.writeFileSync(path.join(dir, "c.js"), "module.exports = 'c';\n");
		fs.writeFileSync(
			path.join(dir, "entry.js"),
			[
				"try { require('./a'); } catch (e) {}",
				"try { require('./b'); } catch (e) {}",
				"try { require('./c'); } catch (e) {}",
				""
			].join("\n")
		);
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const config = () => ({
		mode: "development",
		devtool: false,
		context: dir,
		entry: "./entry.js",
		output: {
			path: path.join(dir, "dist")
		}
	});

	const baseStats = {
		all: false,
		modules: true,
		modulesSpace: Infinity,
		nestedModules: false
	};

	it("groups modules sharing a flag into a group with the flag set to true", async () => {
		const json = await runWebpack(config(), {
			...baseStats,
			groupModulesByAttributes: true
		});
		const group = json.modules.find((m) => m.type === "optional modules");
		expect(group).toBeDefined();
		expect(group.optional).toBe(true);
		expect(Array.isArray(group.children)).toBe(true);
		expect(group.children).toHaveLength(3);
		expect(group.filteredChildren).toBeUndefined();
		const names = group.children.map((c) => c.name).sort();
		expect(names).toEqual(["./a.js", "./b.js", "./c.js"]);
	});

	it("includes aggregated module group info (size) in the group", async () => {
		const json = await runWebpack(config(), {
			...baseStats,
			groupModulesByAttributes: true
		});
		const group = json.modules.find((m) => m.type === "optional modules");
		expect(group).toBeDefined();
		const sum = group.children.reduce((s, c) => s + c.size, 0);
		expect(typeof group.size).toBe("number");
		expect(group.size).toBe(sum);
	});

	it("does not put modules without the flag into the group", async () => {
		const json = await runWebpack(config(), {
			...baseStats,
			groupModulesByAttributes: true
		});
		const group = json.modules.find((m) => m.type === "optional modules");
		expect(group).toBeDefined();
		const topLevelNames = json.modules
			.filter((m) => m.type !== "optional modules")
			.map((m) => m.name);
		expect(topLevelNames).toContain("./entry.js");
		const childNames = group.children.map((c) => c.name);
		expect(childNames).not.toContain("./entry.js");
	});

	it("does not create flag groups when groupModulesByAttributes is false", async () => {
		const json = await runWebpack(config(), {
			...baseStats,
			groupModulesByAttributes: false
		});
		const all = collectModules(json.modules);
		expect(all.some((m) => m.type === "optional modules")).toBe(false);
		const names = json.modules.map((m) => m.name).sort();
		expect(names).toEqual(["./a.js", "./b.js", "./c.js", "./entry.js"]);
	});

	it("does not create groups for flags that no module has", async () => {
		const json = await runWebpack(config(), {
			...baseStats,
			groupModulesByAttributes: true
		});
		const types = json.modules.map((m) => m.type);
		expect(types).not.toContain("modules with errors");
		expect(types).not.toContain("modules with warnings");
		expect(types).not.toContain("modules with assets");
	});
});
