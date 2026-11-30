const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties array", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).not.toHaveBeenCalled();
		expect(exitNode).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for each leaf property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(s => s.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns with a growing stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			seen.push(stack.map(s => s.id));
		});
		expect(seen).toEqual([["a", "b", "c"], ["a", "b", "d"], ["e"]]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0][1]).toBe(inner);
	});

	it("calls enter, leaf and exit in the correct order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push("leaf:" + stack.map(s => s.id).join(".")),
			stack => events.push("enter:" + stack.map(s => s.id).join(".")),
			stack => events.push("exit:" + stack.map(s => s.id).join("."))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("works when callbacks are omitted or undefined", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() => traverseDestructuringAssignmentProperties([a])).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				[a],
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only enterNode", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			enterNode,
			undefined
		);
		expect(enterNode).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const order = [];
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			stack => order.push(stack.length)
		);
		expect(order).toEqual([2, 1]);
	});

	it("uses a shared stack that is empty after traversal", () => {
		const stack = [];
		const stacks = new Set();
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("keeps pre-existing entries in a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			s => seen.push(s.map(n => n.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "x"]]);
		expect(stack).toEqual([base]);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("pops the stack even for deeply nested patterns", () => {
		const stack = [];
		const deep = {
			id: 1,
			pattern: [{ id: 2, pattern: [{ id: 3, pattern: [{ id: 4 }] }] }]
		};
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[deep],
			s => lengths.push(s.length),
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([4]);
		expect(stack.length).toBe(0);
	});
});
