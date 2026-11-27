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

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const events = [];
		const a = leaf("a");
		const b = leaf("b");
		traverseDestructuringAssignmentProperties([a, b], (stack) =>
			events.push(stack.map((p) => p.id))
		);
		expect(events).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const events = [];
		const props = [
			node("a", [leaf("b"), node("c", [leaf("d")])]),
			leaf("e")
		];
		traverseDestructuringAssignmentProperties(
			props,
			(stack) => events.push(["leaf", stack.map((p) => p.id).join(".")]),
			(stack) => events.push(["enter", stack.map((p) => p.id).join(".")]),
			(stack) => events.push(["exit", stack.map((p) => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "a"],
			["enter", "a.b"],
			["leaf", "a.b"],
			["exit", "a.b"],
			["enter", "a.c"],
			["enter", "a.c.d"],
			["leaf", "a.c.d"],
			["exit", "a.c.d"],
			["exit", "a.c"],
			["exit", "a"],
			["enter", "e"],
			["leaf", "e"],
			["exit", "e"]
		]);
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

	it("calls enter and exit for pattern nodes even without onLeftNode", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			(s) => enter(s.length),
			(s) => exit(s.length)
		);
		expect(enter.mock.calls).toEqual([[1], [2]]);
		expect(exit.mock.calls).toEqual([[2], [1]]);
	});

	it("treats a property with empty-array pattern as a pattern (truthy)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [])],
			onLeft,
			enter
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
	});

	it("leaves the provided stack empty after traversal", () => {
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses a provided stack as a prefix", () => {
		const prefix = { id: "root" };
		const stack = [prefix];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			(s) => seen.push(s.map((p) => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([prefix]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			(s) => stacks.push(s),
			(s) => stacks.push(s),
			(s) => stacks.push(s)
		);
		expect(stacks).toHaveLength(3);
		expect(stacks[0]).toBe(stacks[1]);
		expect(stacks[1]).toBe(stacks[2]);
	});

	it("passes the property objects themselves in the stack", () => {
		const inner = leaf("b");
		const outer = node("a", [inner]);
		let captured;
		traverseDestructuringAssignmentProperties([outer], (s) => {
			captured = [...s];
		});
		expect(captured[0]).toBe(outer);
		expect(captured[1]).toBe(inner);
	});

	it("accepts any iterable of properties", () => {
		const seen = [];
		traverseDestructuringAssignmentProperties(
			new Set([leaf("a"), leaf("b")]),
			(s) => seen.push(s[0].id)
		);
		expect(seen).toEqual(["a", "b"]);
	});
});
