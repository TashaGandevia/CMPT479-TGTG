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
	it("pushes prefix when exportInfo is falsy", () => {
		const refs = [];
		processExportInfo("rt", refs, ["a"], undefined);
		expect(refs).toEqual([["a"]]);
	});

	it("does nothing when export is unused", () => {
		const refs = [];
		const visited = new Set();
		const info = makeInfo("a", UsageState.Unused);
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([]);
		expect(visited.size).toBe(0);
		expect(info.getUsed).toHaveBeenCalledWith("rt");
	});

	it("pushes prefix when already visited", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used, undefined);
		const visited = new Set([info]);
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.has(info)).toBe(true);
	});

	it("pushes prefix when used is not OnlyPropertiesUsed", () => {
		const refs = [];
		const visited = new Set();
		const info = makeInfo("a", UsageState.Used, makeExportsInfo([]));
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

	it("pushes prefix when other exports are used", () => {
		const refs = [];
		const visited = new Set();
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([], UsageState.Used)
		);
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.size).toBe(0);
	});

	it("recurses into nested exports and skips unused ones", () => {
		const refs = [];
		const visited = new Set();
		const x = makeInfo("x", UsageState.Used);
		const y = makeInfo("y", UsageState.Unused);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([x, y])
		);
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a", "x"]]);
		expect(visited.size).toBe(0);
	});

	it("recurses multiple levels", () => {
		const refs = [];
		const z = makeInfo("z", UsageState.Used);
		const y = makeInfo(
			"y",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([z])
		);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([y])
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a", "y", "z"]]);
	});

	it("handles empty nested exports by pushing nothing", () => {
		const refs = [];
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([])
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
	});

	it("uses the prefix for default export when defaultPointsToSelf is true", () => {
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

	it("only applies defaultPointsToSelf at the top level", () => {
		const refs = [];
		const innerDefault = makeInfo("default", UsageState.Used);
		const mid = makeInfo(
			"mid",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([innerDefault])
		);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([mid])
		);
		processExportInfo("rt", refs, ["a"], info, true);
		expect(refs).toEqual([["a", "mid", "default"]]);
	});

	it("handles cycles by pushing the prefix on revisit", () => {
		const refs = [];
		const exportsInfo = makeExportsInfo([]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, exportsInfo);
		exportsInfo.orderedExports.push(info);
		const visited = new Set();
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a", "a"]]);
		expect(visited.size).toBe(0);
	});

	it("does not mutate the prefix array", () => {
		const refs = [];
		const prefix = ["a"];
		const x = makeInfo("x", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([x])
		);
		processExportInfo("rt", refs, prefix, info);
		expect(prefix).toEqual(["a"]);
	});

	it("passes runtime to getUsed on nested infos", () => {
		const refs = [];
		const x = makeInfo("x", UsageState.Used);
		const exportsInfo = makeExportsInfo([x]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, exportsInfo);
		processExportInfo("myrt", refs, [], info);
		expect(x.getUsed).toHaveBeenCalledWith("myrt");
		expect(exportsInfo.otherExportsInfo.getUsed).toHaveBeenCalledWith("myrt");
	});
});
