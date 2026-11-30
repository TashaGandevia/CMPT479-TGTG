const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties set", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set(),
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).not.toHaveBeenCalled();
		expect(exitNode).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for leaf properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and maintains the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const leaves = [];
		const entered = [];
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => leaves.push(stack.map(p => p.id).join(".")),
			stack => entered.push(stack.map(p => p.id).join(".")),
			stack => exited.push(stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a", "b.c", "b.d"]);
		expect(entered).toEqual(["a", "b", "b.c", "b.d"]);
		expect(exited).toEqual(["a", "b.c", "b.d", "b"]);
	});

	it("does not call onLeftNode for properties with patterns", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toEqual([]); // stack is emptied afterwards
	});

	it("passes the same stack array to callbacks and empties it at the end", () => {
		const a = { id: "a" };
		const stacks = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.push(s),
			s => stacks.push(s),
			s => stacks.push(s)
		);
		expect(stacks).toHaveLength(3);
		expect(stacks[0]).toBe(stacks[1]);
		expect(stacks[1]).toBe(stacks[2]);
		expect(stacks[0]).toHaveLength(0);
	});

	it("uses a provided stack and leaves it as it was", () => {
		const base = { id: "base" };
		const a = { id: "a" };
		const stack = [base];
		let snapshot;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				snapshot = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(snapshot).toEqual([base, a]);
		expect(stack).toEqual([base]);
	});

	it("works without any callbacks", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		expect(() =>
			traverseDestructuringAssignmentProperties([a])
		).not.toThrow();
	});

	it("calls callbacks in order enter, leaf, exit", () => {
		const a = { id: "a" };
		const order = [];
		traverseDestructuringAssignmentProperties(
			[a],
			() => order.push("leaf"),
			() => order.push("enter"),
			() => order.push("exit")
		);
		expect(order).toEqual(["enter", "leaf", "exit"]);
	});

	it("handles deeply nested patterns", () => {
		const z = { id: "z" };
		const y = { id: "y", pattern: [z] };
		const x = { id: "x", pattern: [y] };
		const depths = [];
		traverseDestructuringAssignmentProperties([x], stack =>
			depths.push(stack.length)
		);
		expect(depths).toEqual([3]);
	});

	it("treats a property with an empty pattern set as a pattern", () => {
		const a = { id: "a", pattern: new Set() };
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});
});
