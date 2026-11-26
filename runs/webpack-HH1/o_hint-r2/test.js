const propertyAccess = require("../lib/util/propertyAccess.js");

describe("propertyAccess", () => {
	it("returns an empty string for an empty array", () => {
		expect(propertyAccess([])).toBe("");
	});

	it("uses dot notation for safe identifiers", () => {
		expect(propertyAccess(["a"])).toBe(".a");
		expect(propertyAccess(["foo", "bar", "baz"])).toBe(".foo.bar.baz");
		expect(propertyAccess(["_private", "$jq", "camelCase9"])).toBe(
			"._private.$jq.camelCase9"
		);
	});

	it("uses bracket notation without quotes for canonical numeric strings", () => {
		expect(propertyAccess(["0"])).toBe("[0]");
		expect(propertyAccess(["123"])).toBe("[123]");
		expect(propertyAccess(["-1"])).toBe("[-1]");
		expect(propertyAccess(["1.5"])).toBe("[1.5]");
	});

	it("quotes numeric-looking strings that are not canonical", () => {
		expect(propertyAccess(["01"])).toBe('["01"]');
		expect(propertyAccess(["-0"])).toBe('["-0"]');
		expect(propertyAccess(["1e21"])).toBe('["1e21"]');
		expect(propertyAccess([" 1"])).toBe('[" 1"]');
		expect(propertyAccess([""])).toBe('[""]');
	});

	it("quotes reserved identifiers", () => {
		expect(propertyAccess(["default"])).toBe('["default"]');
		expect(propertyAccess(["class"])).toBe('["class"]');
		expect(propertyAccess(["null"])).toBe('["null"]');
		expect(propertyAccess(["true"])).toBe('["true"]');
		expect(propertyAccess(["a", "default"])).toBe('.a["default"]');
	});

	it("quotes names that are not safe identifiers", () => {
		expect(propertyAccess(["a-b"])).toBe('["a-b"]');
		expect(propertyAccess(["a b"])).toBe('["a b"]');
		expect(propertyAccess(["1abc"])).toBe('["1abc"]');
		expect(propertyAccess(["a.b"])).toBe('["a.b"]');
	});

	it("escapes special characters in quoted names using JSON.stringify", () => {
		expect(propertyAccess(['a"b'])).toBe('["a\\"b"]');
		expect(propertyAccess(["a\nb"])).toBe('["a\\nb"]');
		expect(propertyAccess(["a\\b"])).toBe('["a\\\\b"]');
	});

	it("mixes the different notations", () => {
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
});
