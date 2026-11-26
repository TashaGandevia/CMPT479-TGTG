const propertyAccess = require("../lib/util/propertyAccess.js");

describe("propertyAccess", () => {
	it("returns an empty string for an empty array", () => {
		expect(propertyAccess([])).toBe("");
	});

	it("uses dot notation for safe identifiers", () => {
		expect(propertyAccess(["a"])).toBe(".a");
		expect(propertyAccess(["foo", "bar", "baz"])).toBe(".foo.bar.baz");
		expect(propertyAccess(["_private", "$dollar", "a1"])).toBe(
			"._private.$dollar.a1"
		);
		expect(propertyAccess(["$"])).toBe(".$");
		expect(propertyAccess(["_"])).toBe("._");
	});

	it("uses bracket notation with bare number for canonical numeric strings", () => {
		expect(propertyAccess(["0"])).toBe("[0]");
		expect(propertyAccess(["123"])).toBe("[123]");
		expect(propertyAccess(["-1"])).toBe("[-1]");
		expect(propertyAccess(["1.5"])).toBe("[1.5]");
	});

	it("quotes numeric-looking strings that are not canonical numbers", () => {
		expect(propertyAccess(["01"])).toBe('["01"]');
		expect(propertyAccess(["1e21"])).toBe('["1e21"]');
		expect(propertyAccess(["+1"])).toBe('["+1"]');
		expect(propertyAccess([" 1"])).toBe('[" 1"]');
	});

	it("quotes reserved words", () => {
		expect(propertyAccess(["default"])).toBe('["default"]');
		expect(propertyAccess(["class"])).toBe('["class"]');
		expect(propertyAccess(["if"])).toBe('["if"]');
		expect(propertyAccess(["null"])).toBe('["null"]');
		expect(propertyAccess(["a", "default", "b"])).toBe('.a["default"].b');
	});

	it("quotes identifiers with unsafe characters", () => {
		expect(propertyAccess(["a-b"])).toBe('["a-b"]');
		expect(propertyAccess(["a b"])).toBe('["a b"]');
		expect(propertyAccess(["a.b"])).toBe('["a.b"]');
		expect(propertyAccess(["1abc"])).toBe('["1abc"]');
	});

	it("quotes the empty string", () => {
		expect(propertyAccess([""])).toBe('[""]');
	});

	it("escapes special characters via JSON.stringify", () => {
		expect(propertyAccess(['a"b'])).toBe('["a\\"b"]');
		expect(propertyAccess(["a\nb"])).toBe('["a\\nb"]');
		expect(propertyAccess(["a\\b"])).toBe('["a\\\\b"]');
	});

	it("quotes non-ASCII identifiers", () => {
		expect(propertyAccess(["é"])).toBe('["é"]');
	});

	it("combines different kinds of properties", () => {
		expect(propertyAccess(["a", "0", "b-c", "d", "default", "10"])).toBe(
			'.a[0]["b-c"].d["default"][10]'
		);
	});

	it("respects the start parameter", () => {
		expect(propertyAccess(["a", "b", "c"], 1)).toBe(".b.c");
		expect(propertyAccess(["a", "b", "c"], 2)).toBe(".c");
		expect(propertyAccess(["a", "0", "c-d"], 1)).toBe('[0]["c-d"]');
	});

	it("returns an empty string when start is at or beyond the length", () => {
		expect(propertyAccess(["a", "b"], 2)).toBe("");
		expect(propertyAccess(["a", "b"], 5)).toBe("");
	});

	it("defaults start to 0", () => {
		expect(propertyAccess(["a", "b"])).toBe(propertyAccess(["a", "b"], 0));
	});

	it("does not mutate the input array", () => {
		const props = ["a", "0", "b-c"];
		propertyAccess(props, 1);
		expect(props).toEqual(["a", "0", "b-c"]);
	});

	it("produces expressions that evaluate to the expected value", () => {
		const obj = {
			a: { "b-c": [10, { default: "ok", 'q"x': 5 }] }
		};
		const props = ["a", "b-c", "1", "default"];
		// eslint-disable-next-line no-new-func
		const value = new Function("obj", `return obj${propertyAccess(props)};`)(obj);
		expect(value).toBe("ok");
		// eslint-disable-next-line no-new-func
		const value2 = new Function(
			"obj",
			`return obj${propertyAccess(["a", "b-c", "1", 'q"x'])};`
		)(obj);
		expect(value2).toBe(5);
	});
});
