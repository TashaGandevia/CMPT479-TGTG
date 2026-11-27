const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([])).toBeUndefined();
	});

	it("does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("does not throw when no callbacks are given", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for flat properties with stack of single element", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], (stack) => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
		expect(seen[0][0]).toBe(a);
		expect(seen[1][0]).toBe(b);
	});

	it("traverses nested patterns with the full stack", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", [c, d]);
		const e = leaf("e");
		const a = node("a", [b, e]);
		const seen = [];
		traverseDestructuringAssignmentProperties([a], (stack) => {
			seen.push(stack.map((p) => p.id).join("."));
		});
		expect(seen).toEqual(["a.b.c", "a.b.d", "a.e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map((p) => p.id)).toEqual(["a", "b"]);
	});

	it("calls enter and exit in the right order", () => {
		const events = [];
		const tree = [node("a", [leaf("b"), leaf("c")]), leaf("d")];
		traverseDestructuringAssignmentProperties(
			tree,
			(s) => events.push(`leaf:${s.map((p) => p.id).join(".")}`),
			(s) => events.push(`enter:${s.map((p) => p.id).join(".")}`),
			(s) => events.push(`exit:${s.map((p) => p.id).join(".")}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"leaf:a.b",
			"exit:a.b",
			"enter:a.c",
			"leaf:a.c",
			"exit:a.c",
			"exit:a",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("works with only enterNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const exits = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			(s) => exits.push(s.map((p) => p.id).join("."))
		);
		expect(exits).toEqual(["a.b", "a"]);
	});

	it("passes the same stack array to all callbacks and empties it at the end", () => {
		const stacks = new Set();
		const record = (s) => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
		const [s] = [...stacks];
		expect(s).toEqual([]);
	});

	it("uses a provided stack and preserves existing entries", () => {
		const base = leaf("base");
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("x")],
			(s) => seen.push(s.map((p) => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "x"]]);
		expect(stack).toEqual([base]);
	});

	it("treats an empty pattern array as a pattern (truthy) and not a leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [])],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("treats a falsy pattern as a leaf", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: undefined }, { id: "b", pattern: null }],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});

	it("handles deep nesting", () => {
		const depth = 50;
		let current = [leaf("leaf")];
		for (let i = 0; i < depth; i++) current = [node(`n${i}`, current)];
		let maxLen = 0;
		traverseDestructuringAssignmentProperties(current, (s) => {
			maxLen = s.length;
		});
		expect(maxLen).toBe(depth + 1);
	});
});
