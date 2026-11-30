const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([], null)).toBeUndefined();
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
			traverseDestructuringAssignmentProperties(
				[node("a", [leaf("b")]), leaf("c")],
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf with the current stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack =>
			seen.push(stack.slice())
		);
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", [c, d]);
		const a = node("a", [b]);
		const e = leaf("e");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, e], stack =>
			seen.push(stack.map(p => p.id).join("."))
		);
		expect(seen).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(p => p.id)).toEqual(["a", "b"]);
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const events = [];
		const props = [node("a", [leaf("b"), leaf("c")]), leaf("d")];
		traverseDestructuringAssignmentProperties(
			props,
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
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
		const ids = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			stack => ids.push(stack[stack.length - 1].id)
		);
		expect(ids).toEqual(["b", "a"]);
	});

	it("uses and empties the provided stack", () => {
		const stack = [];
		const enterLengths = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			s => enterLengths.push(s.length),
			undefined,
			stack
		);
		expect(enterLengths).toEqual([1, 2]);
		expect(stack).toEqual([]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
	});

	it("preserves pre-existing items in a provided stack", () => {
		const base = leaf("base");
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("x")],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "x"]]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with an empty pattern array as a non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [])],
			onLeft,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});
});
