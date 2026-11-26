const propertyAccess = require("../lib/util/propertyAccess.js");

describe("propertyAccess", () => {
	it("returns an empty string for an empty array", () => {
		expect(propertyAccess([])).toBe("");
	});

	it("uses dot notation for safe identifiers", () => {
		expect(propertyAccess(["a"])).toBe(".a");
		expect(propertyAccess(["a", "b", "c"])).toBe(".a.b.c");
		expect(propertyAccess(["_foo", "$bar", "baz1"])).toBe("._foo.$bar.baz1");
	});

	it("uses bracket notation without quotes for canonical numbers", () => {
		expect(propertyAccess(["0"])).toBe("[0]");
		expect(propertyAccess(["10"])).toBe("[10]");
		expect(propertyAccess(["a", "1", "b"])).toBe(".a[1].b");
	});

	it("handles negative and decimal canonical numbers as numeric access", () => {
		expect(propertyAccess(["-1"])).toBe("[-1]");
		expect(propertyAccess(["1.5"])).toBe("[1.5]");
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

	it("quotes reserved identifiers", () => {
		expect(propertyAccess(["default"])).toBe('["default"]');
		expect(propertyAccess(["class"])).toBe('["class"]');
		expect(propertyAccess(["a", "delete"])).toBe('.a["delete"]');
		expect(propertyAccess(["null", "true", "false"])).toBe(
			'["null"]["true"]["false"]'
		);
	});

	it("does not quote identifiers that merely contain reserved words", () => {
		expect(propertyAccess(["defaults"])).toBe(".defaults");
		expect(propertyAccess(["classes"])).toBe(".classes");
	});

	it("quotes unsafe identifiers", () => {
		expect(propertyAccess(["a-b"])).toBe('["a-b"]');
		expect(propertyAccess(["a b"])).toBe('["a b"]');
		expect(propertyAccess(["1abc"])).toBe('["1abc"]');
		expect(propertyAccess(["a.b"])).toBe('["a.b"]');
	});

	it("escapes special characters via JSON.stringify", () => {
		expect(propertyAccess(['a"b'])).toBe('["a\\"b"]');
		expect(propertyAccess(["a\nb"])).toBe('["a\\nb"]');
		expect(propertyAccess(["a\\b"])).toBe('["a\\\\b"]');
	});

	it("handles non-ASCII identifiers by quoting them", () => {
		expect(propertyAccess(["ä"])).toBe('["ä"]');
	});

	it("respects the start parameter", () => {
		expect(propertyAccess(["a", "b", "c"], 1)).toBe(".b.c");
		expect(propertyAccess(["a", "b", "c"], 2)).toBe(".c");
		expect(propertyAccess(["a", "b", "c"], 0)).toBe(".a.b.c");
	});

	it("returns an empty string when start is at or beyond the length", () => {
		expect(propertyAccess(["a", "b"], 2)).toBe("");
		expect(propertyAccess(["a", "b"], 5)).toBe("");
	});

	it("mixes all kinds of access", () => {
		expect(propertyAccess(["a", "0", "default", "x-y", "b"])).toBe(
			'.a[0]["default"]["x-y"].b'
		);
	});

	it("does not mutate the input array", () => {
		const input = ["a", "0", "default"];
		propertyAccess(input, 1);
		expect(input).toEqual(["a", "0", "default"]);
	});
});
