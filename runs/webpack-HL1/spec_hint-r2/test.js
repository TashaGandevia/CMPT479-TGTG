const processExportInfo = require("../lib/dependencies/processExportInfo");
const { UsageState } = require("../lib/ExportsInfo");

const makeInfo = (used, name, exportsInfo) => ({
	name,
	exportsInfo,
	getUsed: jest.fn(() => used)
});

const makeExportsInfo = (orderedExports, otherUsed = UsageState.Unused) => ({
	orderedExports,
	otherExportsInfo: { getUsed: jest.fn(() => otherUsed) }
});

describe("processExportInfo", () => {
	it("pushes prefix when exportInfo is missing", () => {
		const refs = [];
		processExportInfo("rt", refs, ["a"], undefined);
		expect(refs).toEqual([["a"]]);
	});

	it("does nothing when export is unused", () => {
		const refs = [];
		const visited = new Set();
		const info = makeInfo(UsageState.Unused, "a");
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([]);
		expect(visited.size).toBe(0);
		expect(info.getUsed).toHaveBeenCalledWith("rt");
	});

	it("pushes prefix when already visited", () => {
		const refs = [];
		const info = makeInfo(UsageState.Used, "a");
		const visited = new Set([info]);
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.has(info)).toBe(true);
	});

	it("pushes prefix when used is not OnlyPropertiesUsed", () => {
		const refs = [];
		const visited = new Set();
		const info = makeInfo(UsageState.Used, "a", makeExportsInfo([]));
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.size).toBe(0);
	});

	it("pushes prefix when there is no nested exportsInfo", () => {
		const refs = [];
		const info = makeInfo(UsageState.OnlyPropertiesUsed, "a");
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes prefix when other exports are not unused", () => {
		const refs = [];
		const ei = makeExportsInfo([], UsageState.Used);
		const info = makeInfo(UsageState.OnlyPropertiesUsed, "a", ei);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
		expect(ei.otherExportsInfo.getUsed).toHaveBeenCalledWith("rt");
	});

	it("recurses into nested exports", () => {
		const refs = [];
		const visited = new Set();
		const x = makeInfo(UsageState.Used, "x");
		const y = makeInfo(UsageState.Unused, "y");
		const z = makeInfo(UsageState.Used, "z");
		const info = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"a",
			makeExportsInfo([x, y, z])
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
		const leaf = makeInfo(UsageState.Used, "leaf");
		const mid = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"mid",
			makeExportsInfo([leaf])
		);
		const top = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"top",
			makeExportsInfo([mid])
		);
		processExportInfo("rt", refs, [], top);
		expect(refs).toEqual([["mid", "leaf"]]);
	});

	it("keeps prefix for default export when defaultPointsToSelf is true", () => {
		const refs = [];
		const def = makeInfo(UsageState.Used, "default");
		const other = makeInfo(UsageState.Used, "other");
		const info = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"a",
			makeExportsInfo([def, other])
		);
		processExportInfo("rt", refs, ["a"], info, true);
		expect(refs).toEqual([["a"], ["a", "other"]]);
	});

	it("does not collapse default when defaultPointsToSelf is false", () => {
		const refs = [];
		const def = makeInfo(UsageState.Used, "default");
		const info = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"a",
			makeExportsInfo([def])
		);
		processExportInfo("rt", refs, ["a"], info, false);
		expect(refs).toEqual([["a", "default"]]);
	});

	it("handles cycles via alreadyVisited", () => {
		const refs = [];
		const ei = makeExportsInfo([]);
		const info = makeInfo(UsageState.OnlyPropertiesUsed, "a", ei);
		ei.orderedExports.push(info);
		const visited = new Set();
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a", "a"]]);
		expect(visited.size).toBe(0);
	});

	it("does not mutate the prefix array", () => {
		const refs = [];
		const prefix = ["a"];
		const x = makeInfo(UsageState.Used, "x");
		const info = makeInfo(
			UsageState.OnlyPropertiesUsed,
			"a",
			makeExportsInfo([x])
		);
		processExportInfo("rt", refs, prefix, info);
		expect(prefix).toEqual(["a"]);
	});
});
