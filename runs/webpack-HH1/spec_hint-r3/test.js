const propertyAccess = require("../lib/util/propertyAccess.js");

describe("propertyAccess", () => {
	it("returns an empty string for an empty array", () => {
		expect(propertyAccess([])).toBe("");
	});

	it("uses dot notation for safe identifiers", () => {
		expect(propertyAccess(["a"])).toBe(".a");
		expect(propertyAccess(["a", "b", "c"])).toBe(".a.b.c");
		expect(propertyAccess(["_foo", "$bar", "baz9", "A_B"])).toBe(
			"._foo.$bar.baz9.A_B"
		);
	});

	it("uses bracket notation for canonical numeric strings", () => {
		expect(propertyAccess(["0"])).toBe("[0]");
		expect(propertyAccess(["10"])).toBe("[10]");
		expect(propertyAccess(["-1"])).toBe("[-1]");
		expect(propertyAccess(["1.5"])).toBe("[1.5]");
	});

	it("quotes numeric-looking strings that are not canonical", () => {
		expect(propertyAccess(["01"])).toBe('["01"]');
		expect(propertyAccess(["-0"])).toBe('["-0"]');
		expect(propertyAccess(["1e21"])).toBe('["1e21"]');
		expect(propertyAccess(["0x10"])).toBe('["0x10"]');
		expect(propertyAccess([" 1"])).toBe('[" 1"]');
	});

	it("quotes reserved words", () => {
		expect(propertyAccess(["default"])).toBe('["default"]');
		expect(propertyAccess(["class"])).toBe('["class"]');
		expect(propertyAccess(["null"])).toBe('["null"]');
		expect(propertyAccess(["break"])).toBe('["break"]');
	});

	it("quotes names that are not valid identifiers", () => {
		expect(propertyAccess(["a-b"])).toBe('["a-b"]');
		expect(propertyAccess(["a b"])).toBe('["a b"]');
		expect(propertyAccess(["1a"])).toBe('["1a"]');
		expect(propertyAccess([""])).toBe('[""]');
		expect(propertyAccess(["a.b"])).toBe('["a.b"]');
	});

	it("escapes special characters via JSON.stringify", () => {
		expect(propertyAccess(['a"b'])).toBe('["a\\"b"]');
		expect(propertyAccess(["a\nb"])).toBe('["a\\nb"]');
		expect(propertyAccess(["a\\b"])).toBe('["a\\\\b"]');
	});

	it("handles mixed property kinds", () => {
		expect(propertyAccess(["a", "0", "default", "b-c", "d"])).toBe(
			'.a[0]["default"]["b-c"].d'
		);
	});

	it("respects the start parameter", () => {
		expect(propertyAccess(["a", "b", "c"], 1)).toBe(".b.c");
		expect(propertyAccess(["a", "b", "c"], 2)).toBe(".c");
		expect(propertyAccess(["a", "0"], 1)).toBe("[0]");
	});

	it("returns an empty string when start is at or beyond the length", () => {
		expect(propertyAccess(["a", "b"], 2)).toBe("");
		expect(propertyAccess(["a", "b"], 5)).toBe("");
	});

	it("defaults start to 0", () => {
		expect(propertyAccess(["a", "b"])).toBe(propertyAccess(["a", "b"], 0));
	});

	it("does not mutate the input array", () => {
		const props = ["a", "0", "default"];
		propertyAccess(props, 1);
		expect(props).toEqual(["a", "0", "default"]);
	});
});
