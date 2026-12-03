const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const runWebpack = (files, entry = "./index.js") => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-groupByFlag-"));
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(dir, name), content);
	}
	return new Promise((resolve, reject) => {
		const compiler = webpack({
			mode: "development",
			devtool: false,
			target: "node",
			context: dir,
			entry,
			output: { path: path.join(dir, "dist") }
		});
		compiler.run((err, stats) => {
			if (err) {
				compiler.close(() => reject(err));
				return;
			}
			resolve({
				stats,
				dir,
				close: () =>
					new Promise((res) => {
						compiler.close(() => {
							try {
								fs.rmSync(dir, { recursive: true, force: true });
							} catch (_err) {
								// ignore
							}
							res();
						});
					})
			});
		});
	});
};

const collect = (modules, predicate, result = []) => {
	for (const m of modules || []) {
		if (predicate(m)) result.push(m);
		if (m.children) collect(m.children, predicate, result);
		if (m.modules) collect(m.modules, predicate, result);
	}
	return result;
};

const files = {
	"index.js": [
		'try { require("./o1"); } catch (e) {}',
		'try { require("./o2"); } catch (e) {}',
		'try { require("./o3"); } catch (e) {}',
		'try { require("./o4"); } catch (e) {}'
	].join("\n"),
	"o1.js": "module.exports = 1;",
	"o2.js": "module.exports = 2;",
	"o3.js": "module.exports = 3;",
	"o4.js": "module.exports = 4;"
};

describe("groupByFlag (via stats.toJson groupModulesByAttributes)", () => {
	it("groups modules having a truthy flag into a group with type, flag, children and size info", async () => {
		const { stats, close } = await runWebpack(files);
		try {
			const json = stats.toJson({
				all: false,
				modules: true,
				groupModulesByAttributes: true,
				modulesSpace: Infinity
			});
			const groups = collect(
				json.modules,
				(m) => m.type === "optional modules"
			);
			expect(groups.length).toBeGreaterThan(0);
			const group = groups[0];
			expect(group.optional).toBe(true);
			expect(Array.isArray(group.children)).toBe(true);
			expect(group.children.length).toBeGreaterThan(0);
			for (const child of group.children) {
				expect(child.optional).toBe(true);
			}
			expect(typeof group.size).toBe("number");
			expect(group.size).toBeGreaterThan(0);
		} finally {
			await close();
		}
	}, 60000);

	it("does not leave the flagged modules ungrouped at the top level", async () => {
		const { stats, close } = await runWebpack(files);
		try {
			const json = stats.toJson({
				all: false,
				modules: true,
				groupModulesByAttributes: true,
				modulesSpace: Infinity
			});
			const topLevelOptional = (json.modules || []).filter(
				(m) => m.optional === true && m.type === "module"
			);
			expect(topLevelOptional.length).toBe(0);
		} finally {
			await close();
		}
	}, 60000);

	it("does not create flag groups when groupModulesByAttributes is false", async () => {
		const { stats, close } = await runWebpack(files);
		try {
			const json = stats.toJson({
				all: false,
				modules: true,
				groupModulesByAttributes: false,
				modulesSpace: Infinity
			});
			const groups = collect(
				json.modules,
				(m) => m.type === "optional modules"
			);
			expect(groups.length).toBe(0);
			const optionalModules = collect(
				json.modules,
				(m) => m.optional === true
			);
			expect(optionalModules.length).toBeGreaterThanOrEqual(4);
		} finally {
			await close();
		}
	}, 60000);

	it("does not group modules lacking the flag", async () => {
		const { stats, close } = await runWebpack({
			"index.js": 'require("./a"); require("./b");',
			"a.js": "module.exports = 1;",
			"b.js": "module.exports = 2;"
		});
		try {
			const json = stats.toJson({
				all: false,
				modules: true,
				groupModulesByAttributes: true,
				modulesSpace: Infinity
			});
			const groups = collect(
				json.modules,
				(m) => m.type === "optional modules"
			);
			expect(groups.length).toBe(0);
		} finally {
			await close();
		}
	}, 60000);
});
