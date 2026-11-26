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
		expect(propertyAccess(["length"])).toBe(".length");
	});

	it("uses bracket notation for integer-like strings", () => {
		expect(propertyAccess(["0"])).toBe("[0]");
		expect(propertyAccess(["123"])).toBe("[123]");
		expect(propertyAccess(["a", "0", "b"])).toBe(".a[0].b");
	});

	it("uses unquoted brackets for canonical numeric strings", () => {
		expect(propertyAccess(["-1"])).toBe("[-1]");
		expect(propertyAccess(["1.5"])).toBe("[1.5]");
	});

	it("quotes non-canonical numeric strings", () => {
		expect(propertyAccess(["01"])).toBe('["01"]');
		expect(propertyAccess(["-0"])).toBe('["-0"]');
		expect(propertyAccess(["1e3"])).toBe('["1e3"]');
	});

	it("uses quoted bracket notation for reserved words", () => {
		expect(propertyAccess(["default"])).toBe('["default"]');
		expect(propertyAccess(["class"])).toBe('["class"]');
		expect(propertyAccess(["if"])).toBe('["if"]');
		expect(propertyAccess(["module", "default"])).toBe('.module["default"]');
	});

	it("uses quoted bracket notation for non-identifier strings", () => {
		expect(propertyAccess(["a-b"])).toBe('["a-b"]');
		expect(propertyAccess(["a b"])).toBe('["a b"]');
		expect(propertyAccess(["1abc"])).toBe('["1abc"]');
		expect(propertyAccess(["a.b"])).toBe('["a.b"]');
		expect(propertyAccess([""])).toBe('[""]');
	});

	it("escapes special characters via JSON.stringify", () => {
		expect(propertyAccess(['a"b'])).toBe('["a\\"b"]');
		expect(propertyAccess(["a\\b"])).toBe('["a\\\\b"]');
		expect(propertyAccess(["a\nb"])).toBe('["a\\nb"]');
	});

	it("quotes non-ASCII identifiers", () => {
		expect(propertyAccess(["é"])).toBe('["é"]');
	});

	it("handles a mix of different kinds of properties", () => {
		expect(propertyAccess(["a", "0", "default", "b-c", "d"])).toBe(
			'.a[0]["default"]["b-c"].d'
		);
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

	it("does not mutate the input array", () => {
		const props = ["a", "0", "default"];
		propertyAccess(props, 1);
		expect(props).toEqual(["a", "0", "default"]);
	});
});
