const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([], jest.fn())).toBe(
			undefined
		);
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

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], (stack) =>
			seen.push(stack.map((p) => p.id))
		);
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", [c, d]);
		const a = node("a", [b]);
		const e = leaf("e");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, e], (stack) =>
			seen.push(stack.map((p) => p.id).join("."))
		);
		expect(seen).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeft = jest.fn();
		const a = node("a", [leaf("x")]);
		traverseDestructuringAssignmentProperties([a], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enter and exit in the correct order", () => {
		const events = [];
		const a = node("a", [leaf("b"), leaf("c")]);
		traverseDestructuringAssignmentProperties(
			[a],
			(s) => events.push("leaf:" + s.map((p) => p.id).join(".")),
			(s) => events.push("enter:" + s.map((p) => p.id).join(".")),
			(s) => events.push("exit:" + s.map((p) => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"leaf:a.b",
			"exit:a.b",
			"enter:a.c",
			"leaf:a.c",
			"exit:a.c",
			"exit:a"
		]);
	});

	it("works when optional callbacks are omitted or undefined", () => {
		const props = [node("a", [leaf("b")]), leaf("c")];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			enter,
			undefined
		);
		expect(enter).toHaveBeenCalledTimes(3);
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(props, undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(3);
	});

	it("uses a provided stack and restores it afterwards", () => {
		const initial = { id: "root" };
		const stack = [initial];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			(s) => seen.push(s.map((p) => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a", "b"]]);
		expect(stack).toEqual([initial]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = new Set();
		const rec = (s) => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			rec,
			rec,
			rec
		);
		expect(stacks.size).toBe(1);
	});

	it("leaves the stack empty after traversal", () => {
		let captured;
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			(s) => {
				captured = s;
			}
		);
		expect(captured).toEqual([]);
	});

	it("treats a property with an empty pattern array as a node with a pattern", () => {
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
