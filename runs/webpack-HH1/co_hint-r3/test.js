const propertyAccess = require("../lib/util/propertyAccess.js");

describe("propertyAccess", () => {
	it("returns an empty string for an empty array", () => {
		expect(propertyAccess([])).toBe("");
	});

	it("uses dot notation for safe identifiers", () => {
		expect(propertyAccess(["a"])).toBe(".a");
		expect(propertyAccess(["a", "b", "c"])).toBe(".a.b.c");
		expect(propertyAccess(["_foo", "$bar", "baz1", "$", "_"])).toBe(
			"._foo.$bar.baz1.$._"
		);
	});

	it("uses bracket notation for canonical numeric strings", () => {
		expect(propertyAccess(["0"])).toBe("[0]");
		expect(propertyAccess(["123"])).toBe("[123]");
		expect(propertyAccess(["a", "1", "b"])).toBe(".a[1].b");
		expect(propertyAccess(["-1"])).toBe("[-1]");
		expect(propertyAccess(["1.5"])).toBe("[1.5]");
	});

	it("quotes non-canonical numeric strings", () => {
		expect(propertyAccess(["01"])).toBe('["01"]');
		expect(propertyAccess(["1e3"])).toBe('["1e3"]');
		expect(propertyAccess(["-0"])).toBe('["-0"]');
		expect(propertyAccess(["+1"])).toBe('["+1"]');
		expect(propertyAccess([" 1"])).toBe('[" 1"]');
	});

	it("quotes the empty string", () => {
		expect(propertyAccess([""])).toBe('[""]');
	});

	it("quotes reserved identifiers", () => {
		expect(propertyAccess(["default"])).toBe('["default"]');
		expect(propertyAccess(["class", "function"])).toBe(
			'["class"]["function"]'
		);
		expect(propertyAccess(["a", "new", "b"])).toBe('.a["new"].b');
	});

	it("quotes identifiers that are not safe", () => {
		expect(propertyAccess(["a-b"])).toBe('["a-b"]');
		expect(propertyAccess(["1a"])).toBe('["1a"]');
		expect(propertyAccess(["a b"])).toBe('["a b"]');
		expect(propertyAccess(["a.b"])).toBe('["a.b"]');
		expect(propertyAccess(["é"])).toBe('["é"]');
	});

	it("escapes special characters using JSON.stringify", () => {
		expect(propertyAccess(['a"b'])).toBe('["a\\"b"]');
		expect(propertyAccess(["a\nb"])).toBe('["a\\nb"]');
		expect(propertyAccess(["a\\b"])).toBe('["a\\\\b"]');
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

	it("handles mixed kinds of properties", () => {
		expect(propertyAccess(["a", "0", "default", "b-c", "d"])).toBe(
			'.a[0]["default"]["b-c"].d'
		);
	});

	it("treats NaN and Infinity strings as numeric (round-trip equality)", () => {
		expect(propertyAccess(["NaN"])).toBe("[NaN]");
		expect(propertyAccess(["Infinity"])).toBe("[Infinity]");
	});
});
