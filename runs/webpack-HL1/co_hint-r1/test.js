const processExportInfo = require("../lib/dependencies/processExportInfo");
const { UsageState } = require("../lib/ExportsInfo");

const makeExportInfo = (name, used, exportsInfo) => ({
	name,
	exportsInfo,
	getUsed: jest.fn(() => used)
});

const makeExportsInfo = (exports, otherUsed = UsageState.Unused) => ({
	otherExportsInfo: { getUsed: jest.fn(() => otherUsed) },
	orderedExports: exports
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
		const info = makeExportInfo("a", UsageState.Unused);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
		expect(info.getUsed).toHaveBeenCalledWith("rt");
	});

	it("pushes the prefix when already visited", () => {
		const refs = [];
		const info = makeExportInfo("a", UsageState.Used);
		const visited = new Set([info]);
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.has(info)).toBe(true);
	});

	it("pushes the prefix when used is not OnlyPropertiesUsed", () => {
		const refs = [];
		const visited = new Set();
		const info = makeExportInfo("a", UsageState.Used, makeExportsInfo([]));
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.size).toBe(0);
	});

	it("pushes the prefix when OnlyPropertiesUsed but no nested exportsInfo", () => {
		const refs = [];
		const info = makeExportInfo("a", UsageState.OnlyPropertiesUsed);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes the prefix when other exports are used", () => {
		const refs = [];
		const nested = makeExportsInfo(
			[makeExportInfo("x", UsageState.Used)],
			UsageState.Used
		);
		const info = makeExportInfo("a", UsageState.OnlyPropertiesUsed, nested);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
		expect(nested.otherExportsInfo.getUsed).toHaveBeenCalledWith("rt");
	});

	it("recurses into nested exports and skips unused ones", () => {
		const refs = [];
		const nested = makeExportsInfo([
			makeExportInfo("x", UsageState.Used),
			makeExportInfo("y", UsageState.Unused),
			makeExportInfo("z", UsageState.Used)
		]);
		const info = makeExportInfo("a", UsageState.OnlyPropertiesUsed, nested);
		const visited = new Set();
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([
			["a", "x"],
			["a", "z"]
		]);
		expect(visited.size).toBe(0);
	});

	it("recurses multiple levels", () => {
		const refs = [];
		const inner = makeExportsInfo([makeExportInfo("c", UsageState.Used)]);
		const mid = makeExportInfo("b", UsageState.OnlyPropertiesUsed, inner);
		const outer = makeExportsInfo([mid]);
		const info = makeExportInfo("a", UsageState.OnlyPropertiesUsed, outer);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a", "b", "c"]]);
	});

	it("collapses 'default' into the prefix when defaultPointsToSelf is true", () => {
		const refs = [];
		const nested = makeExportsInfo([
			makeExportInfo("default", UsageState.Used),
			makeExportInfo("x", UsageState.Used)
		]);
		const info = makeExportInfo("a", UsageState.OnlyPropertiesUsed, nested);
		processExportInfo("rt", refs, ["a"], info, true);
		expect(refs).toEqual([["a"], ["a", "x"]]);
	});

	it("keeps 'default' in the path when defaultPointsToSelf is false", () => {
		const refs = [];
		const nested = makeExportsInfo([
			makeExportInfo("default", UsageState.Used)
		]);
		const info = makeExportInfo("a", UsageState.OnlyPropertiesUsed, nested);
		processExportInfo("rt", refs, ["a"], info, false);
		expect(refs).toEqual([["a", "default"]]);
	});

	it("only applies defaultPointsToSelf at the first level", () => {
		const refs = [];
		const inner = makeExportsInfo([
			makeExportInfo("default", UsageState.Used)
		]);
		const mid = makeExportInfo("m", UsageState.OnlyPropertiesUsed, inner);
		const outer = makeExportsInfo([mid]);
		const info = makeExportInfo("a", UsageState.OnlyPropertiesUsed, outer);
		processExportInfo("rt", refs, ["a"], info, true);
		expect(refs).toEqual([["a", "m", "default"]]);
	});

	it("handles cycles by pushing the prefix on revisit", () => {
		const refs = [];
		const nested = makeExportsInfo([]);
		const info = makeExportInfo("a", UsageState.OnlyPropertiesUsed, nested);
		nested.orderedExports.push(info);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a", "a"]]);
	});

	it("does not mutate the prefix array", () => {
		const refs = [];
		const prefix = ["a"];
		const nested = makeExportsInfo([makeExportInfo("x", UsageState.Used)]);
		const info = makeExportInfo("a", UsageState.OnlyPropertiesUsed, nested);
		processExportInfo("rt", refs, prefix, info);
		expect(prefix).toEqual(["a"]);
	});
});
