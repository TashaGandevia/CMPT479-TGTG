const processExportInfo = require("../lib/dependencies/processExportInfo");
const { UsageState } = require("../lib/ExportsInfo");

const createExportInfo = (used, options = {}) => {
	const { name, exportsInfo } = options;
	return {
		name,
		exportsInfo,
		getUsed: jest.fn(() => used)
	};
};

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

	it("does nothing when the export is unused", () => {
		const refs = [];
		const info = createExportInfo(UsageState.Unused);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([]);
		expect(info.getUsed).toHaveBeenCalledWith(runtime);
	});

	it("pushes the prefix when the export is fully used", () => {
		const refs = [];
		const info = createExportInfo(UsageState.Used);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes the prefix when only properties are used but there is no nested exportsInfo", () => {
		const refs = [];
		const info = createExportInfo(UsageState.OnlyPropertiesUsed);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes the prefix when other exports are still used", () => {
		const refs = [];
		const nested = createExportsInfo(UsageState.Used, []);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, {
			exportsInfo: nested
		});
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a"]]);
	});

	it("pushes the prefix when exportInfo was already visited", () => {
		const refs = [];
		const info = createExportInfo(UsageState.Used);
		const visited = new Set([info]);
		processExportInfo(runtime, refs, ["a"], info, false, visited);
		expect(refs).toEqual([["a"]]);
		expect(visited.has(info)).toBe(true);
	});

	it("removes exportInfo from visited set when pushing prefix", () => {
		const refs = [];
		const info = createExportInfo(UsageState.Used);
		const visited = new Set();
		processExportInfo(runtime, refs, ["a"], info, false, visited);
		expect(visited.size).toBe(0);
	});

	it("expands nested exports when only properties are used", () => {
		const refs = [];
		const child1 = createExportInfo(UsageState.Used, { name: "x" });
		const child2 = createExportInfo(UsageState.Used, { name: "y" });
		const child3 = createExportInfo(UsageState.Unused, { name: "z" });
		const nested = createExportsInfo(UsageState.Unused, [
			child1,
			child2,
			child3
		]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, {
			exportsInfo: nested
		});
		const visited = new Set();
		processExportInfo(runtime, refs, ["a"], info, false, visited);
		expect(refs).toEqual([
			["a", "x"],
			["a", "y"]
		]);
		expect(visited.size).toBe(0);
	});

	it("expands recursively through multiple levels", () => {
		const refs = [];
		const leaf = createExportInfo(UsageState.Used, { name: "leaf" });
		const midNested = createExportsInfo(UsageState.Unused, [leaf]);
		const mid = createExportInfo(UsageState.OnlyPropertiesUsed, {
			name: "mid",
			exportsInfo: midNested
		});
		const topNested = createExportsInfo(UsageState.Unused, [mid]);
		const top = createExportInfo(UsageState.OnlyPropertiesUsed, {
			exportsInfo: topNested
		});
		processExportInfo(runtime, refs, [], top);
		expect(refs).toEqual([["mid", "leaf"]]);
	});

	it("emits nothing when nested exports are all unused", () => {
		const refs = [];
		const child = createExportInfo(UsageState.Unused, { name: "x" });
		const nested = createExportsInfo(UsageState.Unused, [child]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, {
			exportsInfo: nested
		});
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([]);
	});

	it("uses the parent prefix for 'default' when defaultPointsToSelf is true", () => {
		const refs = [];
		const def = createExportInfo(UsageState.Used, { name: "default" });
		const other = createExportInfo(UsageState.Used, { name: "other" });
		const nested = createExportsInfo(UsageState.Unused, [def, other]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, {
			exportsInfo: nested
		});
		processExportInfo(runtime, refs, ["a"], info, true);
		expect(refs).toEqual([["a"], ["a", "other"]]);
	});

	it("appends 'default' to the prefix when defaultPointsToSelf is false", () => {
		const refs = [];
		const def = createExportInfo(UsageState.Used, { name: "default" });
		const nested = createExportsInfo(UsageState.Unused, [def]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, {
			exportsInfo: nested
		});
		processExportInfo(runtime, refs, ["a"], info, false);
		expect(refs).toEqual([["a", "default"]]);
	});

	it("only applies defaultPointsToSelf at the first level", () => {
		const refs = [];
		const innerDef = createExportInfo(UsageState.Used, { name: "default" });
		const innerNested = createExportsInfo(UsageState.Unused, [innerDef]);
		const def = createExportInfo(UsageState.OnlyPropertiesUsed, {
			name: "default",
			exportsInfo: innerNested
		});
		const nested = createExportsInfo(UsageState.Unused, [def]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, {
			exportsInfo: nested
		});
		processExportInfo(runtime, refs, ["a"], info, true);
		expect(refs).toEqual([["a", "default"]]);
	});

	it("handles cycles by pushing the prefix for the revisited export", () => {
		const refs = [];
		const nested = createExportsInfo(UsageState.Unused, []);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, {
			exportsInfo: nested
		});
		nested.orderedExports.push(
			Object.assign(info, { name: "self" })
		);
		processExportInfo(runtime, refs, ["a"], info);
		expect(refs).toEqual([["a", "self"]]);
	});

	it("passes the runtime to getUsed on nested infos", () => {
		const refs = [];
		const child = createExportInfo(UsageState.Used, { name: "x" });
		const nested = createExportsInfo(UsageState.Unused, [child]);
		const info = createExportInfo(UsageState.OnlyPropertiesUsed, {
			exportsInfo: nested
		});
		const rt = new Set(["r1"]);
		processExportInfo(rt, refs, [], info);
		expect(child.getUsed).toHaveBeenCalledWith(rt);
		expect(nested.otherExportsInfo.getUsed).toHaveBeenCalledWith(rt);
	});
});
