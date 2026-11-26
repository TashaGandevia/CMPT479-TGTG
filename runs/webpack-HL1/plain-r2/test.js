const processExportInfo = require("../lib/dependencies/processExportInfo");
const { UsageState } = require("../lib/ExportsInfo");

const makeInfo = (name, used, exportsInfo) => ({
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
		processExportInfo("rt", refs, ["a"], undefined);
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
		processExportInfo("rt", refs, ["a"], info, false, new Set([info]));
		expect(refs).toEqual([["a"]]);
	});

	it("pushes the prefix when used is not OnlyPropertiesUsed", () => {
		const refs = [];
		const visited = new Set();
		const info = makeInfo(
			"a",
			UsageState.Used,
			makeExportsInfo([makeInfo("x", UsageState.Used)])
		);
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.size).toBe(0);
	});

	it("pushes the prefix when there is no nested exportsInfo", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes the prefix when other exports are not unused", () => {
		const refs = [];
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([makeInfo("x", UsageState.Used)], UsageState.Used)
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("recurses into nested exports and skips unused ones", () => {
		const refs = [];
		const visited = new Set();
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([
				makeInfo("x", UsageState.Used),
				makeInfo("y", UsageState.Unused),
				makeInfo("z", UsageState.Used)
			])
		);
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([
			["a", "x"],
			["a", "z"]
		]);
		expect(visited.size).toBe(0);
	});

	it("recurses multiple levels", () => {
		const refs = [];
		const inner = makeInfo(
			"b",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([makeInfo("c", UsageState.Used)])
		);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([inner])
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a", "b", "c"]]);
	});

	it("produces no references when all nested exports are unused", () => {
		const refs = [];
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([makeInfo("x", UsageState.Unused)])
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
	});

	it("collapses default export into prefix when defaultPointsToSelf", () => {
		const refs = [];
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([
				makeInfo("default", UsageState.Used),
				makeInfo("x", UsageState.Used)
			])
		);
		processExportInfo("rt", refs, ["a"], info, true);
		expect(refs).toEqual([["a"], ["a", "x"]]);
	});

	it("does not collapse default when defaultPointsToSelf is false", () => {
		const refs = [];
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([makeInfo("default", UsageState.Used)])
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a", "default"]]);
	});

	it("handles cycles by pushing the prefix", () => {
		const refs = [];
		const exportsInfo = makeExportsInfo([]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, exportsInfo);
		exportsInfo.orderedExports.push(info);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a", "a"]]);
	});

	it("passes runtime to getUsed on nested infos", () => {
		const refs = [];
		const child = makeInfo("x", UsageState.Used);
		const exportsInfo = makeExportsInfo([child]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, exportsInfo);
		processExportInfo("myRuntime", refs, ["a"], info);
		expect(child.getUsed).toHaveBeenCalledWith("myRuntime");
		expect(exportsInfo.otherExportsInfo.getUsed).toHaveBeenCalledWith(
			"myRuntime"
		);
	});
});
