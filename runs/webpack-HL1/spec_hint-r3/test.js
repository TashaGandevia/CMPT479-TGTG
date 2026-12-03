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
	it("pushes prefix when exportInfo is missing", () => {
		const refs = [];
		processExportInfo("rt", refs, ["a"], undefined);
		expect(refs).toEqual([["a"]]);
	});

	it("does nothing when export is unused", () => {
		const refs = [];
		const info = makeInfo("x", UsageState.Unused);
		const visited = new Set();
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([]);
		expect(visited.size).toBe(0);
		expect(info.getUsed).toHaveBeenCalledWith("rt");
	});

	it("pushes prefix when already visited", () => {
		const refs = [];
		const info = makeInfo("x", UsageState.Used);
		const visited = new Set([info]);
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.has(info)).toBe(true);
	});

	it("pushes prefix when used is not OnlyPropertiesUsed and cleans visited", () => {
		const refs = [];
		const info = makeInfo("x", UsageState.Used, makeExportsInfo([]));
		const visited = new Set();
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.size).toBe(0);
	});

	it("pushes prefix when there is no nested exportsInfo", () => {
		const refs = [];
		const info = makeInfo("x", UsageState.OnlyPropertiesUsed);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes prefix when other exports are used", () => {
		const refs = [];
		const ei = makeExportsInfo([], UsageState.Used);
		const info = makeInfo("x", UsageState.OnlyPropertiesUsed, ei);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
		expect(ei.otherExportsInfo.getUsed).toHaveBeenCalledWith("rt");
	});

	it("recurses into nested exports when only properties are used", () => {
		const refs = [];
		const c1 = makeInfo("b", UsageState.Used);
		const c2 = makeInfo("c", UsageState.Unused);
		const c3 = makeInfo("d", UsageState.Used);
		const info = makeInfo(
			"x",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([c1, c2, c3])
		);
		const visited = new Set();
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([
			["a", "b"],
			["a", "d"]
		]);
		expect(visited.size).toBe(0);
	});

	it("produces nothing when no nested exports and others unused", () => {
		const refs = [];
		const info = makeInfo(
			"x",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([])
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
	});

	it("default export points to self when defaultPointsToSelf is true", () => {
		const refs = [];
		const def = makeInfo("default", UsageState.Used);
		const other = makeInfo("foo", UsageState.Used);
		const info = makeInfo(
			"x",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([def, other])
		);
		processExportInfo("rt", refs, ["a"], info, true);
		expect(refs).toEqual([["a"], ["a", "foo"]]);
	});

	it("default export is appended when defaultPointsToSelf is false", () => {
		const refs = [];
		const def = makeInfo("default", UsageState.Used);
		const info = makeInfo(
			"x",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([def])
		);
		processExportInfo("rt", refs, ["a"], info, false);
		expect(refs).toEqual([["a", "default"]]);
	});

	it("does not propagate defaultPointsToSelf to deeper levels", () => {
		const grandDefault = makeInfo("default", UsageState.Used);
		const child = makeInfo(
			"default",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([grandDefault])
		);
		const info = makeInfo(
			"x",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([child])
		);
		const refs = [];
		processExportInfo("rt", refs, ["a"], info, true);
		expect(refs).toEqual([["a", "default"]]);
	});

	it("handles circular structures via alreadyVisited", () => {
		const exportsInfo = makeExportsInfo([]);
		const info = makeInfo("x", UsageState.OnlyPropertiesUsed, exportsInfo);
		exportsInfo.orderedExports.push(info);
		const refs = [];
		const visited = new Set();
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a", "x"]]);
		expect(visited.size).toBe(0);
	});
});
