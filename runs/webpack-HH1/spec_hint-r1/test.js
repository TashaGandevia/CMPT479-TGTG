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
		expect(propertyAccess(["10"])).toBe("[10]");
		expect(propertyAccess(["-1"])).toBe("[-1]");
		expect(propertyAccess(["1.5"])).toBe("[1.5]");
	});

	it("quotes non-canonical numeric strings", () => {
		expect(propertyAccess(["01"])).toBe('["01"]');
		expect(propertyAccess(["1e3"])).toBe('["1e3"]');
		expect(propertyAccess([" 1"])).toBe('[" 1"]');
		expect(propertyAccess(["+1"])).toBe('["+1"]');
	});

	it("quotes the empty string", () => {
		expect(propertyAccess([""])).toBe('[""]');
	});

	it("quotes identifiers that are not safe", () => {
		expect(propertyAccess(["a-b"])).toBe('["a-b"]');
		expect(propertyAccess(["a b"])).toBe('["a b"]');
		expect(propertyAccess(["1abc"])).toBe('["1abc"]');
		expect(propertyAccess(["a.b"])).toBe('["a.b"]');
		expect(propertyAccess(["é"])).toBe('["é"]');
	});

	it("quotes reserved words", () => {
		expect(propertyAccess(["if"])).toBe('["if"]');
		expect(propertyAccess(["class"])).toBe('["class"]');
		expect(propertyAccess(["default"])).toBe('["default"]');
		expect(propertyAccess(["null"])).toBe('["null"]');
	});

	it("escapes special characters via JSON.stringify", () => {
		expect(propertyAccess(['a"b'])).toBe('["a\\"b"]');
		expect(propertyAccess(["a\nb"])).toBe('["a\\nb"]');
		expect(propertyAccess(["a\\b"])).toBe('["a\\\\b"]');
	});

	it("combines different kinds of properties", () => {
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
		expect(propertyAccess(["a", "b"], 10)).toBe("");
	});

	it("defaults start to 0", () => {
		expect(propertyAccess(["a", "b"])).toBe(propertyAccess(["a", "b"], 0));
		expect(propertyAccess(["a", "b"], undefined)).toBe(".a.b");
	});

	it("does not mutate the input array", () => {
		const props = ["a", "0", "if"];
		propertyAccess(props);
		expect(props).toEqual(["a", "0", "if"]);
	});
});
