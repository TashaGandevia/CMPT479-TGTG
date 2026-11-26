const processExportInfo = require("../lib/dependencies/processExportInfo");
const { UsageState } = require("../lib/ExportsInfo");

const makeInfo = (name, used, exportsInfo) => ({
	name,
	exportsInfo,
	getUsed: jest.fn(() => used)
});

const makeExportsInfo = (children, otherUsed = UsageState.Unused) => ({
	otherExportsInfo: { getUsed: jest.fn(() => otherUsed) },
	orderedExports: children
});

describe("processExportInfo", () => {
	it("pushes prefix when exportInfo is missing", () => {
		const refs = [];
		processExportInfo("rt", refs, ["a"], undefined);
		expect(refs).toEqual([["a"]]);
	});

	it("does nothing when export is unused", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Unused);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
		expect(info.getUsed).toHaveBeenCalledWith("rt");
	});

	it("pushes prefix when used is not OnlyPropertiesUsed", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used, makeExportsInfo([]));
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes prefix when there is no nested exportsInfo", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, undefined);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes prefix when other exports are used", () => {
		const refs = [];
		const ei = makeExportsInfo([], UsageState.Used);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
		expect(ei.otherExportsInfo.getUsed).toHaveBeenCalledWith("rt");
	});

	it("pushes prefix when already visited", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used);
		processExportInfo("rt", refs, ["a"], info, false, new Set([info]));
		expect(refs).toEqual([["a"]]);
	});

	it("recurses into nested exports", () => {
		const refs = [];
		const c1 = makeInfo("x", UsageState.Used);
		const c2 = makeInfo("y", UsageState.Unused);
		const c3 = makeInfo("z", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([c1, c2, c3])
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([
			["a", "x"],
			["a", "z"]
		]);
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

	it("defaultPointsToSelf keeps prefix for default export", () => {
		const refs = [];
		const def = makeInfo("default", UsageState.Used);
		const other = makeInfo("other", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([def, other])
		);
		processExportInfo("rt", refs, ["a"], info, true);
		expect(refs).toEqual([["a"], ["a", "other"]]);
	});

	it("without defaultPointsToSelf default is appended", () => {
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

	it("defaultPointsToSelf only applies at first level", () => {
		const refs = [];
		const innerDefault = makeInfo("default", UsageState.Used);
		const def = makeInfo(
			"default",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([innerDefault])
		);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([def])
		);
		processExportInfo("rt", refs, ["a"], info, true);
		expect(refs).toEqual([["a", "default"]]);
	});

	it("handles cycles by pushing the prefix on revisit", () => {
		const refs = [];
		const ei = makeExportsInfo([]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		ei.orderedExports.push(info);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a", "a"]]);
	});

	it("removes the export from alreadyVisited after processing", () => {
		const visited = new Set();
		const child = makeInfo("x", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([child])
		);
		processExportInfo("rt", [], ["a"], info, false, visited);
		expect(visited.size).toBe(0);

		const info2 = makeInfo("b", UsageState.Used);
		processExportInfo("rt", [], ["b"], info2, false, visited);
		expect(visited.size).toBe(0);
	});

	it("allows the same child visited in sibling branches", () => {
		const refs = [];
		const shared = makeInfo("s", UsageState.Used);
		const b1 = makeInfo(
			"b1",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([shared])
		);
		const b2 = makeInfo(
			"b2",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([shared])
		);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([b1, b2])
		);
		processExportInfo("rt", refs, [], info);
		expect(refs).toEqual([
			["b1", "s"],
			["b2", "s"]
		]);
	});

	it("pushes nothing when nested exports are all unused", () => {
		const refs = [];
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([makeInfo("x", UsageState.Unused)])
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
	});
});
