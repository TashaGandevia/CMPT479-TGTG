const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const runWebpack = (options) =>
	new Promise((resolve, reject) => {
		const compiler = webpack(options);
		compiler.run((err, stats) => {
			if (err) {
				compiler.close(() => reject(err));
				return;
			}
			let json;
			try {
				json = stats.toJson({
					all: false,
					modules: true,
					nestedModules: true,
					modulesSpace: Infinity,
					groupModulesByAttributes: true,
					groupModulesByCacheStatus: false,
					groupModulesByPath: false,
					groupModulesByExtension: false,
					groupModulesByType: false,
					groupModulesByLayer: false
				});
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

const collectGroups = (modules, out = []) => {
	for (const m of modules || []) {
		if (
			Array.isArray(m.children) &&
			m.sizes &&
			typeof m.size === "number" &&
			/ modules$/.test(m.type)
		) {
			out.push(m);
		}
		if (Array.isArray(m.children)) collectGroups(m.children, out);
		if (Array.isArray(m.modules)) collectGroups(m.modules, out);
	}
	return out;
};

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeAll(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-moduleGroup-"));
		fs.writeFileSync(
			path.join(dir, "index.js"),
			"import a from './a';\nimport b from './b';\nconsole.log(a, b);\n"
		);
		fs.writeFileSync(path.join(dir, "a.js"), "export default 'aaaaaaaaaa';\n");
		fs.writeFileSync(
			path.join(dir, "b.js"),
			"export default 'bbbbbbbbbbbbbbbbbbbbbbbb';\n"
		);
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it("sums size and per-type sizes of the children into the group", async () => {
		const json = await runWebpack({
			mode: "none",
			context: dir,
			entry: "./index.js",
			output: { path: path.join(dir, "dist") },
			infrastructureLogging: { level: "none" }
		});

		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);

		for (const group of groups) {
			expect(group.children.length).toBeGreaterThan(0);

			let expectedSize = 0;
			const expectedSizes = {};
			for (const child of group.children) {
				expectedSize += child.size;
				for (const key of Object.keys(child.sizes)) {
					expectedSizes[key] = (expectedSizes[key] || 0) + child.sizes[key];
				}
			}

			expect(group.size).toBe(expectedSize);
			expect(group.sizes).toEqual(expectedSizes);
		}
	});

	it("produces a group with positive size covering several modules", async () => {
		const json = await runWebpack({
			mode: "none",
			context: dir,
			entry: "./index.js",
			output: { path: path.join(dir, "dist2") },
			infrastructureLogging: { level: "none" }
		});

		const groups = collectGroups(json.modules);
		const multi = groups.filter((g) => g.children.length > 1);
		expect(multi.length).toBeGreaterThan(0);
		for (const group of multi) {
			expect(group.size).toBeGreaterThan(0);
			expect(typeof group.sizes).toBe("object");
			const total = Object.keys(group.sizes).reduce(
				(acc, key) => acc + group.sizes[key],
				0
			);
			expect(total).toBe(group.size);
		}
	});
});
