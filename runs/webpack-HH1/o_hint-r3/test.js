const propertyAccess = require("../lib/util/propertyAccess.js");

describe("propertyAccess", () => {
	it("returns an empty string for an empty array", () => {
		expect(propertyAccess([])).toBe("");
	});

	it("uses dot notation for safe identifiers", () => {
		expect(propertyAccess(["a"])).toBe(".a");
		expect(propertyAccess(["a", "b", "c"])).toBe(".a.b.c");
		expect(propertyAccess(["$foo", "_bar", "baz1"])).toBe(".$foo._bar.baz1");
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
		expect(propertyAccess(["1e3"])).toBe('["1e3"]');
	});

	it("uses quoted bracket notation for reserved words", () => {
		expect(propertyAccess(["default"])).toBe('["default"]');
		expect(propertyAccess(["class"])).toBe('["class"]');
		expect(propertyAccess(["null"])).toBe('["null"]');
		expect(propertyAccess(["true"])).toBe('["true"]');
	});

	it("uses quoted bracket notation for non-identifier strings", () => {
		expect(propertyAccess(["a-b"])).toBe('["a-b"]');
		expect(propertyAccess(["a b"])).toBe('["a b"]');
		expect(propertyAccess([""])).toBe('[""]');
		expect(propertyAccess(["1abc"])).toBe('["1abc"]');
		expect(propertyAccess(["é"])).toBe('["é"]');
	});

	it("escapes special characters via JSON.stringify", () => {
		expect(propertyAccess(['a"b'])).toBe('["a\\"b"]');
		expect(propertyAccess(["a\nb"])).toBe('["a\\nb"]');
		expect(propertyAccess(["a\\b"])).toBe('["a\\\\b"]');
	});

	it("handles mixed property kinds", () => {
		expect(propertyAccess(["a", "0", "b-c", "default", "d"])).toBe(
			'.a[0]["b-c"]["default"].d'
		);
	});

	it("respects the start argument", () => {
		expect(propertyAccess(["a", "b", "c"], 1)).toBe(".b.c");
		expect(propertyAccess(["a", "b", "c"], 2)).toBe(".c");
		expect(propertyAccess(["a", "b", "c"], 0)).toBe(".a.b.c");
	});

	it("returns an empty string when start is at or beyond the length", () => {
		expect(propertyAccess(["a", "b"], 2)).toBe("");
		expect(propertyAccess(["a", "b"], 5)).toBe("");
		expect(propertyAccess([], 3)).toBe("");
	});
});
