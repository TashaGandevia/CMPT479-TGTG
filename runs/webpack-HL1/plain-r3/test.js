const processExportInfo = require("../lib/dependencies/processExportInfo");
const { UsageState } = require("../lib/ExportsInfo");

const makeInfo = (used, name, exportsInfo) => ({
	name,
	exportsInfo,
	getUsed: jest.fn(() => used)
});

const makeExportsInfo = (otherUsed, exportsList) => ({
	otherExportsInfo: { getUsed: jest.fn(() => otherUsed) },
	orderedExports: exportsList
});

describe("processExportInfo", () => {
	it("pushes the prefix when exportInfo is missing", () => {
		const refs = [];
		processExportInfo("rt", refs, ["a"], undefined);
		expect(refs).toEqual([["a"]]);
	});

	it("does nothing when the export is unused", () => {
		const refs = [];
		const info = makeInfo(UsageState.Unused, "a");
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
		expect(info.getUsed).toHaveBeenCalledWith("rt");
	});

	it("pushes the prefix when already visited", () => {
		const refs = [];
		const info = makeInfo(UsageState.Used, "a");
		processExportInfo("rt", refs, ["a"], info, false, new Set([info]));
		expect(refs).toEqual([["a"]]);
	});

	it("pushes the prefix when used is not OnlyPropertiesUsed", () => {
		const refs = [];
		const visited = new Set();
		const info = makeInfo(UsageState.Used, "a", makeExportsInfo(UsageState.Unused, []));
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.size).toBe(0);
	});

	it("pushes the prefix when there is no nested exportsInfo", () => {
		const refs = [];
		const info = makeInfo(UsageState.OnlyPropertiesUsed, "a");
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes the prefix when other exports are used", () => {
		const refs = [];
		const info = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"a",
			makeExportsInfo(UsageState.Used, [makeInfo(UsageState.Used, "x")])
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("expands nested used exports when only properties are used", () => {
		const refs = [];
		const x = makeInfo(UsageState.Used, "x");
		const y = makeInfo(UsageState.Unused, "y");
		const z = makeInfo(UsageState.Used, "z");
		const info = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"a",
			makeExportsInfo(UsageState.Unused, [x, y, z])
		);
		const visited = new Set();
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([
			["a", "x"],
			["a", "z"]
		]);
		expect(visited.size).toBe(0);
	});

	it("expands recursively", () => {
		const refs = [];
		const leaf = makeInfo(UsageState.Used, "leaf");
		const mid = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"mid",
			makeExportsInfo(UsageState.Unused, [leaf])
		);
		const top = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"top",
			makeExportsInfo(UsageState.Unused, [mid])
		);
		processExportInfo("rt", refs, [], top);
		expect(refs).toEqual([["mid", "leaf"]]);
	});

	it("emits nothing when all nested exports are unused", () => {
		const refs = [];
		const info = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"a",
			makeExportsInfo(UsageState.Unused, [makeInfo(UsageState.Unused, "x")])
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
	});

	it("keeps prefix for default export when defaultPointsToSelf is true", () => {
		const refs = [];
		const def = makeInfo(UsageState.Used, "default");
		const other = makeInfo(UsageState.Used, "foo");
		const info = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"a",
			makeExportsInfo(UsageState.Unused, [def, other])
		);
		processExportInfo("rt", refs, ["a"], info, true);
		expect(refs).toEqual([["a"], ["a", "foo"]]);
	});

	it("appends default to prefix when defaultPointsToSelf is false", () => {
		const refs = [];
		const def = makeInfo(UsageState.Used, "default");
		const info = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"a",
			makeExportsInfo(UsageState.Unused, [def])
		);
		processExportInfo("rt", refs, ["a"], info, false);
		expect(refs).toEqual([["a", "default"]]);
	});

	it("handles cycles by pushing the prefix at the revisit", () => {
		const refs = [];
		const child = makeInfo(UsageState.Used, "child");
		const info = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"a",
			makeExportsInfo(UsageState.Unused, [])
		);
		info.exportsInfo.orderedExports.push(child, info);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([
			["a", "child"],
			["a", "a"]
		]);
	});
});
