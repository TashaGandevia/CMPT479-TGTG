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

	it("does nothing when unused", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Unused);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
		expect(info.getUsed).toHaveBeenCalledWith("rt");
	});

	it("pushes prefix when used fully (no nested exportsInfo)", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes prefix when OnlyPropertiesUsed but no exportsInfo", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes prefix when other exports are used", () => {
		const refs = [];
		const child = makeInfo("x", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([child], UsageState.Used)
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes prefix when used is not OnlyPropertiesUsed even with exportsInfo", () => {
		const refs = [];
		const child = makeInfo("x", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.Used,
			makeExportsInfo([child], UsageState.Unused)
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("recurses into nested exports when only properties are used", () => {
		const refs = [];
		const x = makeInfo("x", UsageState.Used);
		const y = makeInfo("y", UsageState.Unused);
		const z = makeInfo("z", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([x, y, z])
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
		const root = makeInfo(
			"root",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([mid])
		);
		processExportInfo("rt", refs, [], root);
		expect(refs).toEqual([["mid", "leaf"]]);
	});

	it("pushes nothing when all nested exports are unused", () => {
		const refs = [];
		const x = makeInfo("x", UsageState.Unused);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([x])
		);
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([]);
	});

	it("pushes prefix if exportInfo already visited", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used);
		const visited = new Set([info]);
		processExportInfo("rt", refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
	});

	it("handles cycles by pushing prefix on revisit", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed);
		const ei = makeExportsInfo([info]);
		info.exportsInfo = ei;
		processExportInfo("rt", refs, ["a"], info);
		expect(refs).toEqual([["a", "a"]]);
	});

	it("removes exportInfo from alreadyVisited after processing", () => {
		const visited = new Set();
		const x = makeInfo("x", UsageState.Used);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([x])
		);
		processExportInfo("rt", [], ["a"], info, false, visited);
		expect(visited.size).toBe(0);

		const full = makeInfo("b", UsageState.Used);
		processExportInfo("rt", [], ["b"], full, false, visited);
		expect(visited.size).toBe(0);
	});

	it("collapses default export into prefix when defaultPointsToSelf", () => {
		const refs = [];
		const def = makeInfo("default", UsageState.Used);
		const other = makeInfo("other", UsageState.Used);
		const info = makeInfo(
			"ns",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([def, other])
		);
		processExportInfo("rt", refs, ["ns"], info, true);
		expect(refs).toEqual([["ns"], ["ns", "other"]]);
	});

	it("does not collapse default when defaultPointsToSelf is false", () => {
		const refs = [];
		const def = makeInfo("default", UsageState.Used);
		const info = makeInfo(
			"ns",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([def])
		);
		processExportInfo("rt", refs, ["ns"], info, false);
		expect(refs).toEqual([["ns", "default"]]);
	});

	it("only collapses default at the first level", () => {
		const refs = [];
		const innerDef = makeInfo("default", UsageState.Used);
		const def = makeInfo(
			"default",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([innerDef])
		);
		const info = makeInfo(
			"ns",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([def])
		);
		processExportInfo("rt", refs, ["ns"], info, true);
		expect(refs).toEqual([["ns", "default"]]);
	});

	it("passes runtime to getUsed calls", () => {
		const x = makeInfo("x", UsageState.Used);
		const ei = makeExportsInfo([x]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		processExportInfo("myRuntime", [], ["a"], info);
		expect(info.getUsed).toHaveBeenCalledWith("myRuntime");
		expect(ei.otherExportsInfo.getUsed).toHaveBeenCalledWith("myRuntime");
		expect(x.getUsed).toHaveBeenCalledWith("myRuntime");
	});
});
