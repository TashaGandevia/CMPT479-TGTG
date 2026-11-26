const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const createProject = (files) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-moduleGroup-"));
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return dir;
};

const removeDir = (dir) => {
	fs.rmSync(dir, { recursive: true, force: true });
};

const buildStats = (dir) =>
	new Promise((resolve, reject) => {
		const compiler = webpack(
			{
				mode: "none",
				context: dir,
				entry: "./index.js",
				target: "node",
				output: { path: path.join(dir, "out") }
			},
			(err, stats) => {
				if (err) return reject(err);
				try {
					const json = stats.toJson({
						modules: true,
						groupModulesByAttributes: true,
						groupModulesByCacheStatus: false,
						groupModulesByType: false,
						groupModulesByPath: false,
						groupModulesByExtension: false,
						groupModulesByLayer: false,
						modulesSpace: 1000,
						orphanModules: true,
						dependentModules: true,
						runtimeModules: true,
						cachedModules: true,
						excludeModules: []
					});
					resolve(json);
				} catch (e) {
					reject(e);
				}
			}
		);
		expect(compiler).toBeTruthy();
	});

const findGroups = (modules) =>
	(modules || []).filter(
		(m) => Array.isArray(m.children) && m.children.length > 0
	);

const sumSizes = (children) => {
	const sizes = {};
	let size = 0;
	for (const c of children) {
		size += c.size;
		for (const key of Object.keys(c.sizes)) {
			sizes[key] = (sizes[key] || 0) + c.sizes[key];
		}
	}
	return { size, sizes };
};

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	it("sums size and sizes of grouped children", async () => {
		const files = {
			"index.js": `
try { require("./a"); } catch (e) {}
try { require("./b"); } catch (e) {}
try { require("./c"); } catch (e) {}
`,
			"a.js": 'module.exports = "a";',
			"b.js": 'module.exports = "bbbbbbbbbbbbbbbbbbbb";',
			"c.js": 'module.exports = { value: "cccccccccccccccccccccccccccccccccccc" };'
		};
		const dir = createProject(files);
		try {
			const json = await buildStats(dir);
			const groups = findGroups(json.modules);
			expect(groups.length).toBeGreaterThanOrEqual(1);
			const group = groups.find((g) => g.children.length === 3);
			expect(group).toBeDefined();

			const expected = sumSizes(group.children);
			expect(group.size).toBe(expected.size);
			expect(group.sizes).toEqual(expected.sizes);

			// compare with the real source sizes
			const sourceTotal =
				files["a.js"].length + files["b.js"].length + files["c.js"].length;
			expect(group.size).toBeGreaterThan(0);
			expect(group.sizes.javascript).toBe(sourceTotal);
			expect(group.size).toBe(sourceTotal);
			for (const c of group.children) {
				expect(typeof c.size).toBe("number");
			}
		} finally {
			removeDir(dir);
		}
	});

	it("handles grouped children including an empty module", async () => {
		const files = {
			"index.js": `
try { require("./empty"); } catch (e) {}
try { require("./one"); } catch (e) {}
try { require("./two"); } catch (e) {}
`,
			"empty.js": "",
			"one.js": "module.exports = 1;",
			"two.js": "module.exports = 22222;"
		};
		const dir = createProject(files);
		try {
			const json = await buildStats(dir);
			const groups = findGroups(json.modules);
			const group = groups.find((g) => g.children.length === 3);
			expect(group).toBeDefined();

			const expected = sumSizes(group.children);
			expect(group.size).toBe(expected.size);
			expect(group.sizes).toEqual(expected.sizes);
			expect(group.size).toBe(files["one.js"].length + files["two.js"].length);
		} finally {
			removeDir(dir);
		}
	});
});
