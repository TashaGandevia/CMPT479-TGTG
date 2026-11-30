const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("does not throw when no callbacks are provided", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
	});

	it("calls enter, onLeft, exit for leaf properties in order", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => events.push(["left", stack.map(p => p.id)]),
			stack => events.push(["enter", stack.map(p => p.id)]),
			stack => events.push(["exit", stack.map(p => p.id)])
		);
		expect(events).toEqual([
			["enter", ["a"]],
			["left", ["a"]],
			["exit", ["a"]],
			["enter", ["b"]],
			["left", ["b"]],
			["exit", ["b"]]
		]);
	});

	it("recurses into nested patterns and does not call onLeft for non-leaf nodes", () => {
		const props = [
			{
				id: "a",
				pattern: [{ id: "b" }, { id: "c", pattern: [{ id: "d" }] }]
			},
			{ id: "e" }
		];
		const events = [];
		traverseDestructuringAssignmentProperties(
			props,
			stack => events.push("left:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"left:a.b",
			"exit:a.b",
			"enter:a.c",
			"enter:a.c.d",
			"left:a.c.d",
			"exit:a.c.d",
			"exit:a.c",
			"exit:a",
			"enter:e",
			"left:e",
			"exit:e"
		]);
	});

	it("works with only onLeftNode", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		const leaves = [];
		traverseDestructuringAssignmentProperties(props, stack =>
			leaves.push(stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a.b", "c"]);
	});

	it("works with only enterNode and exitNode", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		const events = [];
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			stack => events.push("enter:" + stack.length),
			stack => events.push("exit:" + stack.length)
		);
		expect(events).toEqual(["enter:1", "enter:2", "exit:2", "exit:1"]);
	});

	it("uses and empties a provided stack, passing the same array to callbacks", () => {
		const stack = [];
		const seen = new Set();
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		traverseDestructuringAssignmentProperties(
			props,
			s => seen.add(s),
			s => seen.add(s),
			s => seen.add(s),
			stack
		);
		expect(seen.size).toBe(1);
		expect(seen.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves pre-existing stack contents", () => {
		const base = { id: "base" };
		const stack = [base];
		const lens = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "a" }],
			s => lens.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(lens).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with an empty-array pattern as non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
