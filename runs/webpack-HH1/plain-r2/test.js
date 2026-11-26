const propertyAccess = require("../lib/util/propertyAccess.js");

describe("propertyAccess", () => {
	it("returns an empty string for an empty array", () => {
		expect(propertyAccess([])).toBe("");
	});

	it("uses dot notation for safe identifiers", () => {
		expect(propertyAccess(["a"])).toBe(".a");
		expect(propertyAccess(["a", "b", "c"])).toBe(".a.b.c");
		expect(propertyAccess(["$", "_", "_a1", "$b2"])).toBe("._.$._a1.$b2".replace("._.$", ".$._"));
	});

	it("uses bracket notation with a bare number for integer-like strings", () => {
		expect(propertyAccess(["0"])).toBe("[0]");
		expect(propertyAccess(["123"])).toBe("[123]");
		expect(propertyAccess(["a", "1", "b"])).toBe(".a[1].b");
	});

	it("treats canonical number strings (negative, decimal) as numeric", () => {
		expect(propertyAccess(["-1"])).toBe("[-1]");
		expect(propertyAccess(["1.5"])).toBe("[1.5]");
	});

	it("quotes number-like strings that are not canonical", () => {
		expect(propertyAccess(["01"])).toBe('["01"]');
		expect(propertyAccess(["-0"])).toBe('["-0"]');
		expect(propertyAccess(["1e21"])).toBe('["1e21"]');
		expect(propertyAccess(["+1"])).toBe('["+1"]');
		expect(propertyAccess([" 1"])).toBe('[" 1"]');
	});

	it("uses JSON-quoted bracket notation for unsafe identifiers", () => {
		expect(propertyAccess(["a-b"])).toBe('["a-b"]');
		expect(propertyAccess(["a b"])).toBe('["a b"]');
		expect(propertyAccess(["1a"])).toBe('["1a"]');
		expect(propertyAccess(["a.b"])).toBe('["a.b"]');
		expect(propertyAccess(["é"])).toBe('["é"]');
	});

	it("quotes the empty string", () => {
		expect(propertyAccess([""])).toBe('[""]');
	});

	it("escapes special characters in quoted keys", () => {
		expect(propertyAccess(['a"b'])).toBe('["a\\"b"]');
		expect(propertyAccess(["a\\b"])).toBe('["a\\\\b"]');
		expect(propertyAccess(["a\nb"])).toBe('["a\\nb"]');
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
		expect(propertyAccess(["classy"])).toBe(".classy");
	});

	it("respects the start parameter", () => {
		expect(propertyAccess(["a", "b", "c"], 1)).toBe(".b.c");
		expect(propertyAccess(["a", "b", "c"], 2)).toBe(".c");
		expect(propertyAccess(["a", "b", "c"], 0)).toBe(".a.b.c");
	});

	it("returns an empty string when start is at or beyond the length", () => {
		expect(propertyAccess(["a", "b"], 2)).toBe("");
		expect(propertyAccess(["a", "b"], 10)).toBe("");
	});

	it("handles mixed property kinds", () => {
		expect(propertyAccess(["exports", "default", "0", "foo-bar", "baz"])).toBe(
			'.exports["default"][0]["foo-bar"].baz'
		);
	});
});
