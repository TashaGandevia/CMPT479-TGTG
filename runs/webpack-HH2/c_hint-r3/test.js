const fs = require("fs");
const os = require("os");
const path = require("path");
const webpack = require("../lib/webpack");

const collectGroups = (modules, out = []) => {
	for (const m of modules || []) {
		if (Array.isArray(m.children)) {
			out.push(m);
			collectGroups(m.children, out);
		}
	}
	return out;
};

const sumSizes = children => {
	const sizes = {};
	let size = 0;
	for (const c of children) {
		size += c.size;
		for (const key of Object.keys(c.sizes || {})) {
			sizes[key] = (sizes[key] || 0) + c.sizes[key];
		}
	}
	return { size, sizes };
};

describe("moduleGroup (via stats.toJson groupModulesByAttributes)", () => {
	let dir;

	beforeAll(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "webpack-HH2-"));
		fs.writeFileSync(
			path.join(dir, "index.js"),
			'require("./a");require("./b");require("./c");require("./d");\n'
		);
		fs.writeFileSync(path.join(dir, "a.js"), "module.exports = 'a';\n");
		fs.writeFileSync(
			path.join(dir, "b.js"),
			"module.exports = 'bbbbbbbbbbbbbbbbbbbb';\n"
		);
		fs.writeFileSync(
			path.join(dir, "c.js"),
			"module.exports = 'cc' + 'cc' + 'cc';\n"
		);
		fs.writeFileSync(path.join(dir, "d.js"), "module.exports = 4;\n");
	});

	afterAll(() => {
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const run = statsOptions =>
		new Promise((resolve, reject) => {
			const compiler = webpack({
				mode: "development",
				devtool: false,
				context: dir,
				entry: "./index.js",
				output: { path: path.join(dir, "dist") }
			});
			compiler.run((err, stats) => {
				if (err) return reject(err);
				let json;
				try {
					json = stats.toJson(statsOptions);
				} catch (e) {
					return compiler.close(() => reject(e));
				}
				compiler.close(err2 => (err2 ? reject(err2) : resolve(json)));
			});
		});

	const groupingOptions = {
		all: false,
		modules: true,
		groupModulesByAttributes: true,
		modulesSpace: Infinity,
		nestedModules: true
	};

	it("produces groups whose size equals the sum of children sizes", async () => {
		const json = await run(groupingOptions);
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const g of groups) {
			const expected = sumSizes(g.children);
			expect(typeof g.size).toBe("number");
			expect(g.size).toBe(expected.size);
			expect(g.size).toBeGreaterThan(0);
		}
	});

	it("aggregates the sizes record per source type", async () => {
		const json = await run(groupingOptions);
		const groups = collectGroups(json.modules);
		expect(groups.length).toBeGreaterThan(0);
		for (const g of groups) {
			const expected = sumSizes(g.children);
			expect(g.sizes).toEqual(expected.sizes);
			expect(Object.keys(g.sizes).length).toBeGreaterThan(0);
		}
	});

	it("does not create groups when grouping is disabled", async () => {
		const json = await run({
			...groupingOptions,
			groupModulesByAttributes: false
		});
		expect(collectGroups(json.modules)).toHaveLength(0);
	});
});
