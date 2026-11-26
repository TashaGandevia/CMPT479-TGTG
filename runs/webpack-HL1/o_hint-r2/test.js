const processExportInfo = require("../lib/dependencies/processExportInfo");
const { UsageState } = require("../lib/ExportsInfo");

const makeInfo = (name, used, exportsInfo, otherUsed) => {
	const info = {
		name,
		getUsed: jest.fn(() => used),
		exportsInfo: undefined
	};
	if (exportsInfo !== undefined) info.exportsInfo = exportsInfo;
	return info;
};

const makeExportsInfo = (children, otherUsed = UsageState.Unused) => ({
	otherExportsInfo: { getUsed: jest.fn(() => otherUsed) },
	orderedExports: children
});

describe("processExportInfo", () => {
	const runtime = "main";

	it("pushes the prefix when exportInfo is missing", () => {
		const refs = [];
		const result = processExportInfo(runtime, refs, ["a"], undefined);
		expect(result).toBeUndefined();
		expect(refs).toEqual([["a"]]);
	});

	it("pushes the prefix when exportInfo is null", () => {
		const refs = [];
		processExportInfo(runtime, refs, [], null);
		expect(refs).toEqual([[]]);
	});

	it("does nothing when the export is unused", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Unused);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([]);
		expect(info.getUsed).toHaveBeenCalledWith(runtime);
	});

	it("pushes prefix when used but not only properties", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes prefix when OnlyPropertiesUsed but there is no nested exportsInfo", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes prefix when other exports are not unused", () => {
		const refs = [];
		const exportsInfo = makeExportsInfo([], UsageState.Used);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, exportsInfo);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("expands nested used exports", () => {
		const refs = [];
		const b = makeInfo("b", UsageState.Used);
		const c = makeInfo("c", UsageState.Unused);
		const d = makeInfo("d", UsageState.Used);
		const exportsInfo = makeExportsInfo([b, c, d]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, exportsInfo);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a", "b"], ["a", "d"]]);
	});

	it("expands deeply nested exports", () => {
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
		processExportInfo(runtime, refs, ["top"], top);
		expect(refs).toEqual([["top", "mid", "leaf"]]);
	});

	it("produces no references when all nested exports are unused", () => {
		const refs = [];
		const b = makeInfo("b", UsageState.Unused);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([b])
		);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([]);
	});

	it("uses the same prefix for default when defaultPointsToSelf is true", () => {
		const refs = [];
		const def = makeInfo("default", UsageState.Used);
		const other = makeInfo("x", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([def, other])
		);
		processExportInfo(runtime, refs, ["a"], info, true);
		expect(refs).toEqual([["a"], ["a", "x"]]);
	});

	it("appends default to prefix when defaultPointsToSelf is false", () => {
		const refs = [];
		const def = makeInfo("default", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([def])
		);
		processExportInfo(runtime, refs, ["a"], info, false);
		expect(refs).toEqual([["a", "default"]]);
	});

	it("does not apply defaultPointsToSelf to nested levels", () => {
		const refs = [];
		const innerDefault = makeInfo("default", UsageState.Used);
		const mid = makeInfo(
			"default",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([innerDefault])
		);
		const top = makeInfo(
			"top",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([mid])
		);
		processExportInfo(runtime, refs, ["t"], top, true);
		expect(refs).toEqual([["t", "default"]]);
	});

	it("pushes prefix when exportInfo was already visited", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used);
		const visited = new Set([info]);
		processExportInfo(runtime, refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.has(info)).toBe(true);
	});

	it("handles cycles without infinite recursion", () => {
		const refs = [];
		const exportsInfo = makeExportsInfo([]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, exportsInfo);
		exportsInfo.orderedExports.push(info);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a", "a"]]);
	});

	it("cleans up alreadyVisited after processing", () => {
		const refs = [];
		const b = makeInfo("b", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([b])
		);
		const visited = new Set();
		processExportInfo(runtime, refs, ["a"], info, false, visited);
		expect(visited.size).toBe(0);
	});

	it("cleans up alreadyVisited when pushing prefix directly", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used);
		const visited = new Set();
		processExportInfo(runtime, refs, ["a"], info, false, visited);
		expect(visited.size).toBe(0);
	});

	it("passes runtime to nested getUsed calls", () => {
		const refs = [];
		const b = makeInfo("b", UsageState.Used);
		const exportsInfo = makeExportsInfo([b]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, exportsInfo);
		processExportInfo(runtime, refs, ["a"], info);
		expect(b.getUsed).toHaveBeenCalledWith(runtime);
		expect(exportsInfo.otherExportsInfo.getUsed).toHaveBeenCalledWith(runtime);
	});
});
