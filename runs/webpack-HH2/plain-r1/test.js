const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const collectGroups = (modules, out = []) => {
	for (const m of modules || []) {
		if (Array.isArray(m.modules) && m.modules.length > 0 && m.children === undefined) {
			out.push({ group: m, children: m.modules });
			collectGroups(m.modules, out);
		}
		if (Array.isArray(m.children) && m.children.length > 0) {
			out.push({ group: m, children: m.children });
			collectGroups(m.children, out);
		}
	}
	return out;
};

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeAll(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-moduleGroup-"));
		fs.mkdirSync(path.join(dir, "src"));
		fs.writeFileSync(
			path.join(dir, "src", "index.js"),
			"require('./a'); require('./b'); require('./c'); require('./d');\n"
		);
		fs.writeFileSync(path.join(dir, "src", "a.js"), "module.exports = 'aaa';\n");
		fs.writeFileSync(
			path.join(dir, "src", "b.js"),
			"module.exports = 'bbbbbbbbbb';\n"
		);
		fs.writeFileSync(
			path.join(dir, "src", "c.js"),
			"module.exports = 'cccccccccccccccccccc';\n"
		);
		fs.writeFileSync(path.join(dir, "src", "d.js"), "module.exports = 1;\n");
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const build = () =>
		new Promise((resolve, reject) => {
			const compiler = webpack(
				{
					mode: "development",
					devtool: false,
					context: dir,
					entry: "./src/index.js",
					output: { path: path.join(dir, "dist") }
				},
				(err, stats) => {
					if (err) return reject(err);
					resolve(
						stats.toJson({
							all: false,
							modules: true,
							nestedModules: true,
							groupModulesByAttributes: true,
							groupModulesByType: false,
							groupModulesByPath: false,
							groupModulesByExtension: false,
							groupModulesByCacheStatus: false,
							groupModulesByLayer: false,
							modulesSpace: Infinity
						})
					);
				}
			);
			expect(compiler).toBeDefined();
		});

	it("sums size of children into the group size", async () => {
		const json = await build();
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const { group, children } of groups) {
			if (typeof group.size !== "number") continue;
			const expected = children.reduce((acc, c) => acc + (c.size || 0), 0);
			expect(group.size).toBe(expected);
		}
	});

	it("sums per-type sizes of children into the group sizes", async () => {
		const json = await build();
		const groups = collectGroups(json.modules).filter(
			({ group }) => group.sizes && typeof group.sizes === "object"
		);
		expect(groups.length).toBeGreaterThan(0);
		for (const { group, children } of groups) {
			const expected = {};
			for (const c of children) {
				for (const key of Object.keys(c.sizes || {})) {
					expected[key] = (expected[key] || 0) + c.sizes[key];
				}
			}
			expect(group.sizes).toEqual(expected);
		}
	});

	it("produces a group with a positive size", async () => {
		const json = await build();
		const groups = collectGroups(json.modules).filter(
			({ group }) => typeof group.size === "number"
		);
		expect(groups.length).toBeGreaterThan(0);
		expect(groups.some(({ group }) => group.size > 0)).toBe(true);
	});
});
