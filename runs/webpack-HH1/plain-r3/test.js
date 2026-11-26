const propertyAccess = require("../lib/util/propertyAccess.js");

describe("propertyAccess", () => {
	it("returns an empty string for an empty array", () => {
		expect(propertyAccess([])).toBe("");
	});

	it("uses dot notation for safe identifiers", () => {
		expect(propertyAccess(["foo"])).toBe(".foo");
		expect(propertyAccess(["_foo"])).toBe("._foo");
		expect(propertyAccess(["$foo"])).toBe(".$foo");
		expect(propertyAccess(["foo1"])).toBe(".foo1");
		expect(propertyAccess(["a", "b", "c"])).toBe(".a.b.c");
	});

	it("uses bracket notation with raw number for canonical numeric strings", () => {
		expect(propertyAccess(["0"])).toBe("[0]");
		expect(propertyAccess(["123"])).toBe("[123]");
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

	it("quotes reserved words", () => {
		expect(propertyAccess(["default"])).toBe('["default"]');
		expect(propertyAccess(["class"])).toBe('["class"]');
		expect(propertyAccess(["function"])).toBe('["function"]');
		expect(propertyAccess(["null"])).toBe('["null"]');
	});

	it("quotes strings that are not safe identifiers", () => {
		expect(propertyAccess(["foo-bar"])).toBe('["foo-bar"]');
		expect(propertyAccess(["a b"])).toBe('["a b"]');
		expect(propertyAccess(["1abc"])).toBe('["1abc"]');
		expect(propertyAccess(["a.b"])).toBe('["a.b"]');
		expect(propertyAccess(["é"])).toBe('["é"]');
	});

	it("escapes special characters via JSON.stringify", () => {
		expect(propertyAccess(['a"b'])).toBe('["a\\"b"]');
		expect(propertyAccess(["a\\b"])).toBe('["a\\\\b"]');
		expect(propertyAccess(["a\nb"])).toBe('["a\\nb"]');
	});

	it("combines different kinds of properties", () => {
		expect(propertyAccess(["a", "0", "default", "b-c", "d"])).toBe(
			'.a[0]["default"]["b-c"].d'
		);
	});

	it("respects the start parameter", () => {
		expect(propertyAccess(["a", "b", "c"], 1)).toBe(".b.c");
		expect(propertyAccess(["a", "b", "c"], 2)).toBe(".c");
		expect(propertyAccess(["a", "b", "c"], 3)).toBe("");
		expect(propertyAccess(["a", "b", "c"], 10)).toBe("");
		expect(propertyAccess(["a", "b", "c"], 0)).toBe(".a.b.c");
	});

	it("does not mutate the input array", () => {
		const props = ["a", "0", "default"];
		propertyAccess(props, 1);
		expect(props).toEqual(["a", "0", "default"]);
	});
});
