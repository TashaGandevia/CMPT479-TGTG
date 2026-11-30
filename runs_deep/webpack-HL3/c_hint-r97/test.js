const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties array", () => {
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

	it("calls onLeftNode for leaf properties with the stack containing the property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		const onLeft = jest.fn(stack => seen.push([...stack]));
		traverseDestructuringAssignmentProperties([a, b], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(2);
		expect(seen[0]).toEqual([a]);
		expect(seen[1]).toEqual([b]);
		expect(seen[0][0]).toBe(a);
		expect(seen[1][0]).toBe(b);
	});

	it("calls enter and exit for each property, in order", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => events.push(["leaf", stack.map(p => p.id)]),
			stack => events.push(["enter", stack.map(p => p.id)]),
			stack => events.push(["exit", stack.map(p => p.id)])
		);
		expect(events).toEqual([
			["enter", ["a"]],
			["leaf", ["a"]],
			["exit", ["a"]],
			["enter", ["b"]],
			["leaf", ["b"]],
			["exit", ["b"]]
		]);
	});

	it("recurses into nested patterns and does not call onLeftNode for non-leaf nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push(["leaf", stack.map(p => p.id).join(".")]),
			stack => events.push(["enter", stack.map(p => p.id).join(".")]),
			stack => events.push(["exit", stack.map(p => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "a"],
			["enter", "a.b"],
			["enter", "a.b.c"],
			["leaf", "a.b.c"],
			["exit", "a.b.c"],
			["exit", "a.b"],
			["exit", "a"]
		]);
	});

	it("handles siblings with mixed nesting", () => {
		const props = [
			{ id: "a", pattern: [{ id: "x" }, { id: "y" }] },
			{ id: "b" }
		];
		const leaves = [];
		traverseDestructuringAssignmentProperties(props, stack =>
			leaves.push(stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a.x", "a.y", "b"]);
	});

	it("empties the stack after traversal when using a custom stack", () => {
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }],
			() => {},
			() => {},
			() => {},
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses the provided stack as a prefix", () => {
		const root = { id: "root" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "a" }],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = new Set();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
	});

	it("works when only exitNode is provided", () => {
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeft,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});
});
