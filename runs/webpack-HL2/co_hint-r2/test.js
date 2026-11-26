const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

describe("groupByFlag (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeAll(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-groupbyflag-"));
		fs.writeFileSync(
			path.join(dir, "loader.js"),
			`module.exports = function (source) {
	const name = require("path").basename(this.resourcePath);
	if (name.startsWith("warn")) this.emitWarning(new Error("w " + name));
	if (name.startsWith("err")) this.emitError(new Error("e " + name));
	return source;
};
`
		);
		fs.writeFileSync(path.join(dir, "warn1.js"), "module.exports = 'w1';");
		fs.writeFileSync(path.join(dir, "warn2.js"), "module.exports = 'w2';");
		fs.writeFileSync(path.join(dir, "err1.js"), "module.exports = 'e1';");
		fs.writeFileSync(path.join(dir, "err2.js"), "module.exports = 'e2';");
		fs.writeFileSync(path.join(dir, "plain1.js"), "module.exports = 'p1';");
		fs.writeFileSync(path.join(dir, "plain2.js"), "module.exports = 'p2';");
		fs.writeFileSync(
			path.join(dir, "index.js"),
			[
				"require('./warn1');",
				"require('./warn2');",
				"require('./err1');",
				"require('./err2');",
				"require('./plain1');",
				"require('./plain2');"
			].join("\n")
		);
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const run = (statsOptions) =>
		new Promise((resolve, reject) => {
			const compiler = webpack({
				mode: "none",
				context: dir,
				entry: "./index.js",
				output: { path: path.join(dir, "dist") },
				module: {
					rules: [{ test: /\.js$/, use: path.join(dir, "loader.js") }]
				}
			});
			compiler.run((err, stats) => {
				if (err) return reject(err);
				let json;
				try {
					json = stats.toJson({
						all: false,
						modules: true,
						groupModulesByAttributes: true,
						groupModulesByCacheStatus: false,
						groupModulesByType: false,
						groupModulesByPath: false,
						groupModulesByExtension: false,
						groupModulesByLayer: false,
						modulesSpace: 1000,
						...statsOptions
					});
				} catch (e) {
					return compiler.close(() => reject(e));
				}
				compiler.close((err2) => (err2 ? reject(err2) : resolve(json)));
			});
		});

	const names = (group) => group.children.map((c) => c.name).sort();

	it("creates a group for modules with errors", async () => {
		const json = await run();
		const group = json.modules.find((m) => m.type === "modules with errors");
		expect(group).toBeDefined();
		expect(group.errors).toBe(true);
		expect(Array.isArray(group.children)).toBe(true);
		expect(names(group)).toEqual(["./err1.js", "./err2.js"]);
		expect(group).not.toHaveProperty("filteredChildren");
	});

	it("creates a group for modules with warnings", async () => {
		const json = await run();
		const group = json.modules.find((m) => m.type === "modules with warnings");
		expect(group).toBeDefined();
		expect(group.warnings).toBe(true);
		expect(names(group)).toEqual(["./warn1.js", "./warn2.js"]);
		expect(group).not.toHaveProperty("filteredChildren");
	});

	it("does not put modules without the flag into the flag group", async () => {
		const json = await run();
		const errGroup = json.modules.find((m) => m.type === "modules with errors");
		const warnGroup = json.modules.find(
			(m) => m.type === "modules with warnings"
		);
		for (const child of [...errGroup.children, ...warnGroup.children]) {
			expect(child.name).not.toMatch(/plain|index/);
		}
		const remaining = json.modules
			.filter((m) => !m.type.startsWith("modules with"))
			.map((m) => m.name);
		expect(remaining).toEqual(
			expect.arrayContaining(["./plain1.js", "./plain2.js"])
		);
	});

	it("includes aggregated size information from moduleGroup", async () => {
		const json = await run();
		const group = json.modules.find((m) => m.type === "modules with errors");
		expect(typeof group.size).toBe("number");
		const sum = group.children.reduce((acc, c) => acc + c.size, 0);
		expect(group.size).toBe(sum);
	});

	it("does not create flag groups when groupModulesByAttributes is false", async () => {
		const json = await run({ groupModulesByAttributes: false });
		const types = json.modules.map((m) => m.type);
		expect(types).not.toContain("modules with errors");
		expect(types).not.toContain("modules with warnings");
		const modNames = json.modules.map((m) => m.name);
		expect(modNames).toEqual(
			expect.arrayContaining(["./err1.js", "./warn1.js"])
		);
	});
});
