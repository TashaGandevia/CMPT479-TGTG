const processExportInfo = require("../lib/dependencies/processExportInfo");
const { UsageState } = require("../lib/ExportsInfo");

const makeInfo = (name, used, exportsInfo) => ({
	name,
	getUsed: jest.fn(() => used),
	exportsInfo
});

const makeExportsInfo = (children, otherUsed = UsageState.Unused) => ({
	otherExportsInfo: { getUsed: jest.fn(() => otherUsed) },
	orderedExports: children
});

describe("processExportInfo", () => {
	it("pushes the prefix when exportInfo is missing", () => {
		const refs = [];
		const result = processExportInfo("rt", refs, ["a"], undefined);
		expect(result).toBeUndefined();
		expect(refs).toEqual([["a"]]);
	});

	it("does nothing when the export is unused", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Unused);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
		expect(info.getUsed).toHaveBeenCalledWith("rt");
	});

	it("pushes the prefix when already visited", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used);
		const visited = new Set([info]);
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.has(info)).toBe(true);
	});

	it("pushes the prefix when fully used", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used);
		const visited = new Set();
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.size).toBe(0);
	});

	it("pushes the prefix when only properties used but there is no nested exportsInfo", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, undefined);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes the prefix when other exports are not unused", () => {
		const refs = [];
		const ei = makeExportsInfo([], UsageState.Used);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
		expect(ei.otherExportsInfo.getUsed).toHaveBeenCalledWith("rt");
	});

	it("recurses into nested exports when only properties are used", () => {
		const refs = [];
		const b = makeInfo("b", UsageState.Used);
		const c = makeInfo("c", UsageState.Unused);
		const d = makeInfo("d", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([b, c, d])
		);
		const visited = new Set();
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a", "b"], ["a", "d"]]);
		expect(visited.size).toBe(0);
	});

	it("recurses multiple levels", () => {
		const refs = [];
		const leaf = makeInfo("leaf", UsageState.Used);
		const mid = makeInfo(
			"mid",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([leaf])
		);
		const top = makeInfo(
			"top",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([mid])
		);
		processExportInfo("rt", refs, [], top);
		expect(refs).toEqual([["mid", "leaf"]]);
	});

	it("uses the parent prefix for 'default' when defaultPointsToSelf is true", () => {
		const refs = [];
		const def = makeInfo("default", UsageState.Used);
		const other = makeInfo("x", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([def, other])
		);
		processExportInfo("rt", refs, ["a"], info, true);
		expect(refs).toEqual([["a"], ["a", "x"]]);
	});

	it("does not collapse 'default' when defaultPointsToSelf is false", () => {
		const refs = [];
		const def = makeInfo("default", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([def])
		);
		processExportInfo("rt", refs, ["a"], info, false);
		expect(refs).toEqual([["a", "default"]]);
	});

	it("handles cycles by pushing the prefix for the revisited export", () => {
		const refs = [];
		const exportsInfo = makeExportsInfo([]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, exportsInfo);
		exportsInfo.orderedExports.push(info);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a", "a"]]);
	});

	it("pushes nothing for an empty nested exportsInfo", () => {
		const refs = [];
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([])
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
	});
});
