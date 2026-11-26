const propertyAccess = require("../lib/util/propertyAccess.js");

describe("propertyAccess", () => {
	it("returns an empty string for an empty property list", () => {
		expect(propertyAccess([])).toBe("");
	});

	it("uses dot notation for safe identifiers", () => {
		expect(propertyAccess(["a"])).toBe(".a");
		expect(propertyAccess(["a", "b", "c"])).toBe(".a.b.c");
		expect(propertyAccess(["$foo", "_bar", "a1", "Object"])).toBe(
			".$foo._bar.a1.Object"
		);
	});

	it("uses bracket notation without quotes for canonical numeric strings", () => {
		expect(propertyAccess(["0"])).toBe("[0]");
		expect(propertyAccess(["123"])).toBe("[123]");
		expect(propertyAccess(["-1"])).toBe("[-1]");
		expect(propertyAccess(["1.5"])).toBe("[1.5]");
	});

	it("quotes numeric-looking strings that are not canonical numbers", () => {
		expect(propertyAccess(["01"])).toBe('["01"]');
		expect(propertyAccess(["-0"])).toBe('["-0"]');
		expect(propertyAccess(["1e21"])).toBe('["1e21"]');
		expect(propertyAccess([" 1"])).toBe('[" 1"]');
	});

	it("uses quoted bracket notation for reserved words", () => {
		expect(propertyAccess(["class"])).toBe('["class"]');
		expect(propertyAccess(["function"])).toBe('["function"]');
		expect(propertyAccess(["default"])).toBe('["default"]');
	});

	it("does not treat differently-cased reserved words as reserved", () => {
		expect(propertyAccess(["Class"])).toBe(".Class");
	});

	it("uses quoted bracket notation for non-identifier strings", () => {
		expect(propertyAccess(["a-b"])).toBe('["a-b"]');
		expect(propertyAccess(["a b"])).toBe('["a b"]');
		expect(propertyAccess(["1abc"])).toBe('["1abc"]');
		expect(propertyAccess([""])).toBe('[""]');
	});

	it("escapes special characters via JSON.stringify", () => {
		expect(propertyAccess(['a"b'])).toBe('["a\\"b"]');
		expect(propertyAccess(["a\\b"])).toBe('["a\\\\b"]');
		expect(propertyAccess(["a\nb"])).toBe('["a\\nb"]');
	});

	it("handles mixed property kinds", () => {
		expect(propertyAccess(["a", "0", "b-c", "d", "if"])).toBe(
			'.a[0]["b-c"].d["if"]'
		);
	});

	it("respects the start parameter", () => {
		expect(propertyAccess(["a", "b", "c"], 1)).toBe(".b.c");
		expect(propertyAccess(["a", "b", "c"], 2)).toBe(".c");
		expect(propertyAccess(["a", "0", "c"], 1)).toBe("[0].c");
	});

	it("returns an empty string when start is at or beyond the length", () => {
		expect(propertyAccess(["a", "b"], 2)).toBe("");
		expect(propertyAccess(["a", "b"], 10)).toBe("");
	});

	it("defaults start to 0", () => {
		expect(propertyAccess(["a", "b"])).toBe(propertyAccess(["a", "b"], 0));
	});
});
