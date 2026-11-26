const processExportInfo = require("../lib/dependencies/processExportInfo");
const { UsageState } = require("../lib/ExportsInfo");

const makeInfo = (name, used, exportsInfo) => ({
	name,
	getUsed: jest.fn(() => used),
	exportsInfo
});

const makeExportsInfo = (exportsList, otherUsed = UsageState.Unused) => ({
	otherExportsInfo: { getUsed: jest.fn(() => otherUsed) },
	orderedExports: exportsList
});

describe("processExportInfo", () => {
	it("pushes the prefix when exportInfo is missing", () => {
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
		const nested = makeExportsInfo([], UsageState.Used);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, nested);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
		expect(nested.otherExportsInfo.getUsed).toHaveBeenCalledWith("rt");
	});

	it("pushes prefix when already visited", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used);
		processExportInfo("rt", refs, ["x"], info, false, new Set([info]));
		expect(refs).toEqual([["x"]]);
	});

	it("expands nested exports when only properties are used", () => {
		const refs = [];
		const child1 = makeInfo("b", UsageState.Used);
		const child2 = makeInfo("c", UsageState.Unused);
		const child3 = makeInfo("d", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([child1, child2, child3])
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([
			["a", "b"],
			["a", "d"]
		]);
	});

	it("recurses into deeper levels", () => {
		const refs = [];
		const leaf = makeInfo("z", UsageState.Used);
		const mid = makeInfo(
			"y",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([leaf])
		);
		const top = makeInfo(
			"x",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([mid])
		);
		processExportInfo("rt", refs, ["x"], top);
		expect(refs).toEqual([["x", "y", "z"]]);
	});

	it("uses the prefix for default export when defaultPointsToSelf is true", () => {
		const refs = [];
		const def = makeInfo("default", UsageState.Used);
		const other = makeInfo("foo", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([def, other])
		);
		processExportInfo("rt", refs, ["a"], info, true);
		expect(refs).toEqual([["a"], ["a", "foo"]]);
	});

	it("does not collapse default when defaultPointsToSelf is false", () => {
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

	it("only applies defaultPointsToSelf at the first level", () => {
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

	it("removes the visited entry after processing so siblings can reuse it", () => {
		const refs = [];
		const shared = makeInfo("s", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([shared, shared])
		);
		const visited = new Set();
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([
			["a", "s"],
			["a", "s"]
		]);
		expect(visited.size).toBe(0);
	});

	it("handles cycles by pushing the prefix at the repeated node", () => {
		const refs = [];
		const nested = makeExportsInfo([]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, nested);
		nested.orderedExports.push(info);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a", "a"]]);
	});

	it("passes runtime through to nested getUsed calls", () => {
		const refs = [];
		const child = makeInfo("b", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([child])
		);
		processExportInfo("my-runtime", refs, ["a"], info);
		expect(child.getUsed).toHaveBeenCalledWith("my-runtime");
	});
});
