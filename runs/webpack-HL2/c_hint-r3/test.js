const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const writeFiles = (dir, files) => {
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
};

const build = (dir, statsOptions) =>
	new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "none",
			devtool: false,
			context: dir,
			entry: "./index.js",
			target: "node",
			output: { path: path.join(dir, "dist") },
			infrastructureLogging: { level: "none" }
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

const findGroups = (modules, type, result = []) => {
	for (const m of modules || []) {
		if (m.type === type) result.push(m);
		if (Array.isArray(m.children)) findGroups(m.children, type, result);
		if (Array.isArray(m.modules)) findGroups(m.modules, type, result);
	}
	return result;
};

const leaves = (modules, result = []) => {
	for (const m of modules || []) {
		if (Array.isArray(m.children)) {
			leaves(m.children, result);
		} else {
			result.push(m);
		}
	}
	return result;
};

describe("groupByFlag (via groupModulesByAttributes)", () => {
	let dir;

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-groupByFlag-"));
	});

	afterEach(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const baseStats = {
		all: false,
		modules: true,
		errors: false,
		warnings: false,
		modulesSpace: 1000,
		groupModulesByAttributes: true
	};

	it("groups optional modules into a group flagged with optional: true", async () => {
		writeFiles(dir, {
			"index.js": `
require("./a");
require("./b");
require("./c");
try { require("./opt1"); } catch (e) {}
try { require("./opt2"); } catch (e) {}
try { require("./opt3"); } catch (e) {}
`,
			"a.js": "module.exports = 'a';",
			"b.js": "module.exports = 'b';",
			"c.js": "module.exports = 'c';",
			"opt1.js": "module.exports = 'opt1';",
			"opt2.js": "module.exports = 'opt2';",
			"opt3.js": "module.exports = 'opt3';"
		});
		const json = await build(dir, baseStats);
		const groups = findGroups(json.modules, "optional modules");
		expect(groups.length).toBeGreaterThan(0);
		const group = groups[0];
		expect(group.optional).toBe(true);
		expect(Array.isArray(group.children)).toBe(true);
		const names = leaves(group.children)
			.map((m) => m.name)
			.sort();
		expect(names).toEqual(["./opt1.js", "./opt2.js", "./opt3.js"]);
	});

	it("does not put non-optional modules into the optional group", async () => {
		writeFiles(dir, {
			"index.js": `
require("./a");
require("./b");
try { require("./opt1"); } catch (e) {}
try { require("./opt2"); } catch (e) {}
`,
			"a.js": "module.exports = 'a';",
			"b.js": "module.exports = 'b';",
			"opt1.js": "module.exports = 'opt1';",
			"opt2.js": "module.exports = 'opt2';"
		});
		const json = await build(dir, baseStats);
		const groups = findGroups(json.modules, "optional modules");
		expect(groups.length).toBeGreaterThan(0);
		const names = leaves(groups[0].children).map((m) => m.name);
		expect(names).not.toContain("./a.js");
		expect(names).not.toContain("./b.js");
		expect(names).not.toContain("./index.js");
	});

	it("reports a group size equal to the sum of its children sizes", async () => {
		writeFiles(dir, {
			"index.js": `
require("./a");
try { require("./opt1"); } catch (e) {}
try { require("./opt2"); } catch (e) {}
`,
			"a.js": "module.exports = 'a';",
			"opt1.js": "module.exports = 'opt1 content';",
			"opt2.js": "module.exports = 'opt2';"
		});
		const json = await build(dir, baseStats);
		const groups = findGroups(json.modules, "optional modules");
		expect(groups.length).toBeGreaterThan(0);
		const group = groups[0];
		const total = leaves(group.children).reduce((sum, m) => sum + m.size, 0);
		expect(typeof group.size).toBe("number");
		expect(group.size).toBe(total);
	});

	it("groups modules with errors into a group flagged with errors: true", async () => {
		writeFiles(dir, {
			"index.js": `
require("./a");
require("./bad1");
require("./bad2");
`,
			"a.js": "module.exports = 'a';",
			"bad1.js": "module.exports = ;",
			"bad2.js": "var = = ;"
		});
		const json = await build(dir, baseStats);
		const groups = findGroups(json.modules, "modules with errors");
		expect(groups.length).toBeGreaterThan(0);
		const group = groups[0];
		expect(group.errors).toBe(true);
		const names = leaves(group.children)
			.map((m) => m.name)
			.sort();
		expect(names).toEqual(["./bad1.js", "./bad2.js"]);
	});

	it("does not create attribute groups when groupModulesByAttributes is false", async () => {
		writeFiles(dir, {
			"index.js": `
require("./a");
try { require("./opt1"); } catch (e) {}
try { require("./opt2"); } catch (e) {}
`,
			"a.js": "module.exports = 'a';",
			"opt1.js": "module.exports = 'opt1';",
			"opt2.js": "module.exports = 'opt2';"
		});
		const json = await build(dir, {
			...baseStats,
			groupModulesByAttributes: false
		});
		expect(findGroups(json.modules, "optional modules")).toHaveLength(0);
		expect(findGroups(json.modules, "modules with errors")).toHaveLength(0);
		const names = leaves(json.modules).map((m) => m.name);
		expect(names).toEqual(
			expect.arrayContaining(["./opt1.js", "./opt2.js", "./a.js"])
		);
	});
});
