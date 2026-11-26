const propertyAccess = require("../lib/util/propertyAccess.js");

describe("propertyAccess", () => {
	it("returns an empty string for an empty array", () => {
		expect(propertyAccess([])).toBe("");
	});

	it("uses dot notation for safe identifiers", () => {
		expect(propertyAccess(["a"])).toBe(".a");
		expect(propertyAccess(["foo", "bar", "baz"])).toBe(".foo.bar.baz");
		expect(propertyAccess(["_private", "$dollar", "camelCase1"])).toBe(
			"._private.$dollar.camelCase1"
		);
	});

	it("uses bracket notation with bare numbers for canonical numeric strings", () => {
		expect(propertyAccess(["0"])).toBe("[0]");
		expect(propertyAccess(["123"])).toBe("[123]");
		expect(propertyAccess(["a", "1", "b"])).toBe(".a[1].b");
	});

	it("treats canonical non-integer numeric strings as numbers", () => {
		expect(propertyAccess(["1.5"])).toBe("[1.5]");
		expect(propertyAccess(["-1"])).toBe("[-1]");
	});

	it("quotes non-canonical numeric strings", () => {
		expect(propertyAccess(["01"])).toBe('["01"]');
		expect(propertyAccess(["-0"])).toBe('["-0"]');
		expect(propertyAccess(["1e21"])).toBe('["1e21"]');
		expect(propertyAccess(["1 "])).toBe('["1 "]');
	});

	it("quotes the empty string", () => {
		expect(propertyAccess([""])).toBe('[""]');
	});

	it("uses JSON-quoted bracket notation for unsafe identifiers", () => {
		expect(propertyAccess(["a-b"])).toBe('["a-b"]');
		expect(propertyAccess(["a b"])).toBe('["a b"]');
		expect(propertyAccess(["1abc"])).toBe('["1abc"]');
		expect(propertyAccess(["a.b"])).toBe('["a.b"]');
	});

	it("escapes quotes and special characters via JSON.stringify", () => {
		expect(propertyAccess(['a"b'])).toBe('["a\\"b"]');
		expect(propertyAccess(["a\nb"])).toBe('["a\\nb"]');
		expect(propertyAccess(["a\\b"])).toBe('["a\\\\b"]');
	});

	it("uses bracket notation for reserved words", () => {
		expect(propertyAccess(["default"])).toBe('["default"]');
		expect(propertyAccess(["class"])).toBe('["class"]');
		expect(propertyAccess(["if"])).toBe('["if"]');
		expect(propertyAccess(["null"])).toBe('["null"]');
		expect(propertyAccess(["true"])).toBe('["true"]');
	});

	it("does not treat words merely containing reserved words as reserved", () => {
		expect(propertyAccess(["defaults"])).toBe(".defaults");
		expect(propertyAccess(["classes"])).toBe(".classes");
	});

	it("is case-sensitive with reserved words", () => {
		expect(propertyAccess(["Default"])).toBe(".Default");
		expect(propertyAccess(["Class"])).toBe(".Class");
	});

	it("handles a mix of all kinds", () => {
		expect(propertyAccess(["a", "0", "b-c", "default", "d"])).toBe(
			'.a[0]["b-c"]["default"].d'
		);
	});

	it("respects the start parameter", () => {
		expect(propertyAccess(["a", "b", "c"], 1)).toBe(".b.c");
		expect(propertyAccess(["a", "b", "c"], 2)).toBe(".c");
		expect(propertyAccess(["a", "0", "c"], 1)).toBe("[0].c");
	});

	it("returns an empty string when start is at or beyond the length", () => {
		expect(propertyAccess(["a", "b"], 2)).toBe("");
		expect(propertyAccess(["a", "b"], 5)).toBe("");
	});

	it("starts at 0 by default", () => {
		expect(propertyAccess(["a", "b"])).toBe(propertyAccess(["a", "b"], 0));
	});
});
