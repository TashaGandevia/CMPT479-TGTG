const processExportInfo = require("../lib/dependencies/processExportInfo");
const { UsageState } = require("../lib/ExportsInfo");

const createExportInfo = (used, name, exportsInfo) => ({
	name,
	getUsed: jest.fn(() => used),
	exportsInfo
});

const createExportsInfo = (otherUsed, exports) => ({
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
		const info = createExportInfo(UsageState.Unused, "a");
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([]);
		expect(info.getUsed).toHaveBeenCalledWith(runtime);
	});

	it("pushes the prefix when export is fully used", () => {
		const refs = [];
		const info = createExportInfo(UsageState.Used, "a");
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes the prefix when OnlyPropertiesUsed but no nested exportsInfo", () => {
		const refs = [];
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, "a");
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes the prefix when other exports are used", () => {
		const refs = [];
		const nested = createExportsInfo(UsageState.Used, [
			createExportInfo(UsageState.Used, "x")
		]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, "a", nested);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("expands nested used exports when only properties are used", () => {
		const refs = [];
		const nested = createExportsInfo(UsageState.Unused, [
			createExportInfo(UsageState.Used, "x"),
			createExportInfo(UsageState.Unused, "y"),
			createExportInfo(UsageState.Used, "z")
		]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, "a", nested);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([
			["a", "x"],
			["a", "z"]
		]);
	});

	it("expands recursively", () => {
		const refs = [];
		const inner = createExportsInfo(UsageState.Unused, [
			createExportInfo(UsageState.Used, "c")
		]);
		const nested = createExportsInfo(UsageState.Unused, [
			createExportInfo(UsageState.OnlyPropertiesUsed, "b", inner)
		]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, "a", nested);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a", "b", "c"]]);
	});

	it("pushes nothing when nested exports are all unused", () => {
		const refs = [];
		const nested = createExportsInfo(UsageState.Unused, [
			createExportInfo(UsageState.Unused, "x")
		]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, "a", nested);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([]);
	});

	it("collapses default into the prefix when defaultPointsToSelf is true", () => {
		const refs = [];
		const nested = createExportsInfo(UsageState.Unused, [
			createExportInfo(UsageState.Used, "default"),
			createExportInfo(UsageState.Used, "x")
		]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, "a", nested);
		processExportInfo(runtime, refs, ["a"], info, true);
		expect(refs).toEqual([["a"], ["a", "x"]]);
	});

	it("keeps default in the path when defaultPointsToSelf is false", () => {
		const refs = [];
		const nested = createExportsInfo(UsageState.Unused, [
			createExportInfo(UsageState.Used, "default")
		]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, "a", nested);
		processExportInfo(runtime, refs, ["a"], info, false);
		expect(refs).toEqual([["a", "default"]]);
	});

	it("does not apply defaultPointsToSelf to deeper levels", () => {
		const refs = [];
		const inner = createExportsInfo(UsageState.Unused, [
			createExportInfo(UsageState.Used, "default")
		]);
		const nested = createExportsInfo(UsageState.Unused, [
			createExportInfo(UsageState.OnlyPropertiesUsed, "b", inner)
		]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, "a", nested);
		processExportInfo(runtime, refs, ["a"], info, true);
		expect(refs).toEqual([["a", "b", "default"]]);
	});

	it("pushes the prefix when the export was already visited", () => {
		const refs = [];
		const info = createExportInfo(UsageState.Used, "a");
		const visited = new Set([info]);
		processExportInfo(runtime, refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.has(info)).toBe(true);
	});

	it("handles cycles by pushing the prefix on revisit", () => {
		const refs = [];
		const nested = createExportsInfo(UsageState.Unused, []);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, "a", nested);
		nested.orderedExports.push(info);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a", "a"]]);
	});

	it("removes the export from alreadyVisited after processing", () => {
		const refs = [];
		const visited = new Set();
		const nested = createExportsInfo(UsageState.Unused, [
			createExportInfo(UsageState.Used, "x")
		]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, "a", nested);
		processExportInfo(runtime, refs, ["a"], info, false, visited);
		expect(visited.size).toBe(0);

		processExportInfo(runtime, refs, ["b"], createExportInfo(UsageState.Used, "b"), false, visited);
		expect(visited.size).toBe(0);
	});

	it("allows the same export to appear in sibling branches", () => {
		const refs = [];
		const shared = createExportInfo(UsageState.Used, "s");
		const nested = createExportsInfo(UsageState.Unused, [shared, shared]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, "a", nested);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([
			["a", "s"],
			["a", "s"]
		]);
	});

	it("does not mutate the prefix array", () => {
		const refs = [];
		const prefix = ["a"];
		const nested = createExportsInfo(UsageState.Unused, [
			createExportInfo(UsageState.Used, "x")
		]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, "a", nested);
		processExportInfo(runtime, refs, prefix, info);
		expect(prefix).toEqual(["a"]);
	});

	it("passes runtime to getUsed calls", () => {
		const refs = [];
		const nested = createExportsInfo(UsageState.Unused, []);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, "a", nested);
		processExportInfo("rt", refs, ["a"], info);
		expect(info.getUsed).toHaveBeenCalledWith("rt");
		expect(nested.otherExportsInfo.getUsed).toHaveBeenCalledWith("rt");
	});
});
