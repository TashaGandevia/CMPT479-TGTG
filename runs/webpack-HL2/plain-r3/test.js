const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const runWebpack = (config) =>
	new Promise((resolve, reject) => {
		const compiler = webpack(config);
		compiler.run((err, stats) => {
			compiler.close((err2) => {
				if (err || err2) return reject(err || err2);
				resolve(stats);
			});
		});
	});

describe("groupByFlag (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-groupByFlag-"));
	});

	afterEach(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const write = (name, content) =>
		fs.writeFileSync(path.join(dir, name), content);

	const build = (files, toJsonOptions) => {
		for (const [name, content] of Object.entries(files)) {
			write(name, content);
		}
		return runWebpack({
			mode: "none",
			context: dir,
			entry: "./index.js",
			devtool: false,
			target: "node",
			output: { path: path.join(dir, "dist") }
		}).then((stats) =>
			stats.toJson({
				all: false,
				modules: true,
				modulesSpace: 1000,
				...toJsonOptions
			})
		);
	};

	it("groups optional modules into a group with filteredChildren (exclude = true)", async () => {
		const json = await build(
			{
				"index.js": 'try { require("./opt"); } catch (e) {}\n',
				"opt.js": "module.exports = 1;\n"
			},
			{ groupModulesByAttributes: true }
		);
		const group = json.modules.find((m) => m.type === "optional modules");
		expect(group).toBeDefined();
		expect(group.optional).toBe(true);
		expect(group.filteredChildren).toBe(1);
		expect(group.children).toBeUndefined();
		expect(typeof group.size).toBe("number");
		expect(group.size).toBeGreaterThan(0);
		// the optional module itself is not listed at top level
		expect(json.modules.some((m) => m.name === "./opt.js")).toBe(false);
	});

	it("does not create an optional group when no module is optional", async () => {
		const json = await build(
			{
				"index.js": 'require("./dep");\n',
				"dep.js": "module.exports = 1;\n"
			},
			{ groupModulesByAttributes: true }
		);
		expect(json.modules.some((m) => m.type === "optional modules")).toBe(false);
	});

	it("does not create flag groups when groupModulesByAttributes is false", async () => {
		const json = await build(
			{
				"index.js": 'try { require("./opt"); } catch (e) {}\n',
				"opt.js": "module.exports = 1;\n"
			},
			{ groupModulesByAttributes: false }
		);
		expect(json.modules.some((m) => m.type === "optional modules")).toBe(false);
		expect(json.modules.some((m) => m.name === "./opt.js")).toBe(true);
	});

	it("groups modules with errors into a group with errors: true", async () => {
		const json = await build(
			{
				"index.js": 'require("./bad");\n',
				"bad.js": "this is ( not valid javascript {{{\n"
			},
			{ groupModulesByAttributes: true }
		);
		const group = json.modules.find((m) => m.type === "modules with errors");
		expect(group).toBeDefined();
		expect(group.errors).toBe(true);
		expect(group.filteredChildren).toBe(1);
		expect(group.children).toBeUndefined();
		expect(typeof group.size).toBe("number");
	});
});
