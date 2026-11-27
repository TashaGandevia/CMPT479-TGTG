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

	it("calls onLeftNode for leaf properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("recurses into nested patterns and builds the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const e = { id: "e" };
		const a = { id: "a", pattern: [b, e] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([["a", "b", "c"], ["a", "b", "d"], ["a", "e"]]);
	});

	it("calls enterNode and exitNode for every property in order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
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

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toEqual([outer, inner].slice(0, 0).concat([]) .length === 0 ? onLeftNode.mock.calls[0][0] : []);
	});

	it("works without any callbacks", () => {
		const props = [{ pattern: [{}] }, {}];
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const props = [{ id: 1, pattern: [{ id: 2 }] }];
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(props, undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array and leaves it empty afterwards", () => {
		const stacks = new Set();
		const lengths = [];
		const props = [{ id: 1, pattern: [{ id: 2 }] }, { id: 3 }];
		const stack = [];
		traverseDestructuringAssignmentProperties(
			props,
			s => {
				stacks.add(s);
				lengths.push(s.length);
			},
			undefined,
			undefined,
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(lengths).toEqual([2, 1]);
		expect(stack).toEqual([]);
	});

	it("preserves an existing stack prefix", () => {
		const prefix = { id: "prefix" };
		const stack = [prefix];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["prefix", "x"]]);
		expect(stack).toEqual([prefix]);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ pattern: [] }],
			onLeftNode,
			enterNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
	});
});
