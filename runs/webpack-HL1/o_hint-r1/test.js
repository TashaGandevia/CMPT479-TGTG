const processExportInfo = require("../lib/dependencies/processExportInfo");
const { UsageState } = require("../lib/ExportsInfo");

const makeInfo = (name, used, exportsInfo, otherUsed = UsageState.Unused) => {
	const info = {
		name,
		getUsed: jest.fn(() => used),
		exportsInfo
	};
	return info;
};

const makeExportsInfo = (exports, otherUsed = UsageState.Unused) => ({
	otherExportsInfo: { getUsed: jest.fn(() => otherUsed) },
	orderedExports: exports
});

describe("processExportInfo", () => {
	const runtime = "main";

	it("pushes the prefix when exportInfo is missing", () => {
		const refs = [];
		const result = processExportInfo(runtime, refs, ["a"], undefined);
		expect(result).toBeUndefined();
		expect(refs).toEqual([["a"]]);
	});

	it("does nothing when export is unused", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Unused);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([]);
		expect(info.getUsed).toHaveBeenCalledWith(runtime);
	});

	it("pushes prefix when used is not OnlyPropertiesUsed", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used, makeExportsInfo([]));
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes prefix when there is no nested exportsInfo", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, undefined);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes prefix when other exports are used", () => {
		const refs = [];
		const ei = makeExportsInfo([], UsageState.Used);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
		expect(ei.otherExportsInfo.getUsed).toHaveBeenCalledWith(runtime);
	});

	it("pushes prefix when already visited", () => {
		const refs = [];
		const info = makeInfo("a", UsageState.Used);
		const visited = new Set([info]);
		processExportInfo(runtime, refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
	});

	it("recurses into nested exports and skips unused ones", () => {
		const refs = [];
		const b = makeInfo("b", UsageState.Used);
		const c = makeInfo("c", UsageState.Unused);
		const d = makeInfo("d", UsageState.Used);
		const ei = makeExportsInfo([b, c, d]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([
			["a", "b"],
			["a", "d"]
		]);
	});

	it("recurses multiple levels deep", () => {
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
		processExportInfo(runtime, refs, [], top);
		expect(refs).toEqual([["mid", "leaf"]]);
	});

	it("emits nothing when nested exports are all unused", () => {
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

	it("collapses default into the prefix when defaultPointsToSelf is true", () => {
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

	it("does not collapse default when defaultPointsToSelf is false", () => {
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

	it("only applies defaultPointsToSelf at the top level", () => {
		const refs = [];
		const innerDefault = makeInfo("default", UsageState.Used);
		const mid = makeInfo(
			"m",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([innerDefault])
		);
		const info = makeInfo(
			"a",
			UsageState.OnlyPropertiesUsed,
			makeExportsInfo([mid])
		);
		processExportInfo(runtime, refs, ["a"], info, true);
		expect(refs).toEqual([["a", "m", "default"]]);
	});

	it("removes the exportInfo from alreadyVisited after processing", () => {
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

		const info2 = makeInfo("z", UsageState.Used, makeExportsInfo([]));
		processExportInfo(runtime, refs, ["z"], info2, false, visited);
		expect(visited.size).toBe(0);
	});

	it("detects cycles and pushes the prefix instead of looping", () => {
		const refs = [];
		const ei = makeExportsInfo([]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		ei.orderedExports.push(info);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a", "a"]]);
	});

	it("passes runtime to getUsed calls", () => {
		const refs = [];
		const b = makeInfo("b", UsageState.Used);
		const ei = makeExportsInfo([b]);
		const info = makeInfo("a", UsageState.OnlyPropertiesUsed, ei);
		const rt = new Set(["r1"]);
		processExportInfo(rt, refs, ["a"], info);
		expect(info.getUsed).toHaveBeenCalledWith(rt);
		expect(b.getUsed).toHaveBeenCalledWith(rt);
		expect(ei.otherExportsInfo.getUsed).toHaveBeenCalledWith(rt);
	});
});
