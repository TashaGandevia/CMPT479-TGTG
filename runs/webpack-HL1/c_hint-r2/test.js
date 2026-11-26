const processExportInfo = require("../lib/dependencies/processExportInfo");
const { UsageState } = require("../lib/ExportsInfo");

const makeInfo = (name, used, exportsInfo) => ({
	name,
	exportsInfo,
	getUsed: jest.fn(() => used)
});

const makeExportsInfo = (otherUsed, exports) => ({
	otherExportsInfo: { getUsed: jest.fn(() => otherUsed) },
	orderedExports: exports
});

describe("processExportInfo", () => {
	it("pushes prefix when exportInfo is falsy", () => {
		const refs = [];
		processExportInfo("rt", refs, ["a"], undefined);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes prefix when exportInfo is null", () => {
		const refs = [];
		processExportInfo("rt", refs, [], null);
		expect(refs).toEqual([[]]);
	});

	it("does nothing when unused", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Unused);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
		expect(info.getUsed).toHaveBeenCalledWith("rt");
	});

	it("pushes prefix when already visited", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used);
		const visited = new Set([info]);
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.has(info)).toBe(true);
	});

	it("pushes prefix when used is not OnlyPropertiesUsed", () => {
		const refs = [];
		const visited = new Set();
		const info = makeInfo("a", UsageState.Used);
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.size).toBe(0);
	});

	it("pushes prefix when OnlyPropertiesUsed but no nested exportsInfo", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, undefined);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes prefix when other exports are not unused", () => {
		const refs = [];
		const ei = makeExportsInfo(UsageState.Used, [
			makeInfo("x", UsageState.Used)
		]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
		expect(ei.otherExportsInfo.getUsed).toHaveBeenCalledWith("rt");
	});

	it("expands nested used properties", () => {
		const refs = [];
		const ei = makeExportsInfo(UsageState.Unused, [
			makeInfo("x", UsageState.Used),
			makeInfo("y", UsageState.Unused),
			makeInfo("z", UsageState.Used)
		]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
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
		const inner = makeExportsInfo(UsageState.Unused, [
			makeInfo("deep", UsageState.Used)
		]);
		const ei = makeExportsInfo(UsageState.Unused, [
			makeInfo("x", UsageState.OnlyPropertiesUsed, inner)
		]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a", "x", "deep"]]);
	});

	it("produces nothing when all nested exports are unused", () => {
		const refs = [];
		const ei = makeExportsInfo(UsageState.Unused, [
			makeInfo("x", UsageState.Unused)
		]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
	});

	it("keeps prefix for default export when defaultPointsToSelf is true", () => {
		const refs = [];
		const ei = makeExportsInfo(UsageState.Unused, [
			makeInfo("default", UsageState.Used),
			makeInfo("other", UsageState.Used)
		]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		processExportInfo("rt", refs, ["a"], info, true);
		expect(refs).toEqual([["a"], ["a", "other"]]);
	});

	it("appends default when defaultPointsToSelf is false", () => {
		const refs = [];
		const ei = makeExportsInfo(UsageState.Unused, [
			makeInfo("default", UsageState.Used)
		]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		processExportInfo("rt", refs, ["a"], info, false);
		expect(refs).toEqual([["a", "default"]]);
	});

	it("handles cycles via alreadyVisited", () => {
		const refs = [];
		const ei = makeExportsInfo(UsageState.Unused, []);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		ei.orderedExports.push(info);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a", "a"]]);
	});

	it("does not mutate the prefix array", () => {
		const refs = [];
		const prefix = ["a"];
		const ei = makeExportsInfo(UsageState.Unused, [
			makeInfo("x", UsageState.Used)
		]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		processExportInfo("rt", refs, prefix, info);
		expect(prefix).toEqual(["a"]);
	});
});
