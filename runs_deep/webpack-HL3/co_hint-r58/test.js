const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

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

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", new Set([leaf("c")]))
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf with the stack containing the property", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], (stack) => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("calls enter and exit for each property in order", () => {
		const a = leaf("a");
		const b = leaf("b");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			undefined,
			(stack) => events.push(["enter", stack.map((p) => p.id)]),
			(stack) => events.push(["exit", stack.map((p) => p.id)])
		);
		expect(events).toEqual([
			["enter", ["a"]],
			["exit", ["a"]],
			["enter", ["b"]],
			["exit", ["b"]]
		]);
	});

	it("traverses nested patterns, building up the stack", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", [c, d]);
		const e = leaf("e");
		const a = node("a", [b, e]);
		const events = [];
		const snap = (type) => (stack) =>
			events.push(type + ":" + stack.map((p) => p.id).join("."));
		traverseDestructuringAssignmentProperties(
			[a],
			snap("leaf"),
			snap("enter"),
			snap("exit")
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"enter:a.b.d",
			"leaf:a.b.d",
			"exit:a.b.d",
			"exit:a.b",
			"enter:a.e",
			"leaf:a.e",
			"exit:a.e",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		const inner = leaf("x");
		traverseDestructuringAssignmentProperties(
			[node("p", [inner])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([expect.objectContaining({ id: "p" }), inner]);
	});

	it("empties the stack after traversal and uses the same stack array", () => {
		const stacks = new Set();
		const track = (stack) => stacks.add(stack);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			track,
			track,
			track
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing contents", () => {
		const base = leaf("base");
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			(s) => seen.push(s.map((p) => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with a pattern as non-leaf even with only enter/exit", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("supports iterables such as Sets", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set([leaf("a"), leaf("b")]),
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});

	it("propagates errors thrown from callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([leaf("a")], () => {
				throw new Error("boom");
			})
		).toThrow("boom");
	});
});
