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

	it("traverses nested patterns and builds the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(s => s.id));
		});
		expect(leaves).toEqual([["a", "b", "c"], ["a", "b", "d"], ["e"]]);
	});

	it("calls enterNode and exitNode in the correct order, including for nodes with patterns", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b],
			stack => events.push("leaf:" + stack.map(s => s.id).join("/")),
			stack => events.push("enter:" + stack.map(s => s.id).join("/")),
			stack => events.push("exit:" + stack.map(s => s.id).join("/"))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b/c",
			"leaf:b/c",
			"exit:b/c",
			"exit:b"
		]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const onLeftNode = jest.fn();
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toContain(inner);
	});

	it("works when callbacks are omitted", () => {
		const props = [{ pattern: [{}] }, {}];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(props, undefined, undefined, undefined)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const props = [{ id: 1, pattern: [{ id: 2 }] }];
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(props, undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(props, undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("leaves the stack empty after traversal and uses the same stack array", () => {
		const stacks = new Set();
		const lengthsAtExit = [];
		const props = [{ pattern: [{}, {}] }, {}];
		const customStack = [];
		traverseDestructuringAssignmentProperties(
			props,
			stack => stacks.add(stack),
			stack => stacks.add(stack),
			stack => lengthsAtExit.push(stack.length),
			customStack
		);
		expect(customStack).toHaveLength(0);
		expect(stacks.size).toBe(1);
		expect(stacks.has(customStack)).toBe(true);
		expect(lengthsAtExit).toEqual([2, 2, 1, 1]);
	});

	it("respects a pre-populated stack", () => {
		const base = { id: "base" };
		const p = { id: "p" };
		const seen = [];
		const stack = [base];
		traverseDestructuringAssignmentProperties(
			[p],
			s => seen.push(s.map(x => x.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "p"]]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with an empty pattern array as having a pattern", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ pattern: [] }],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("works with a Set of properties (any iterable)", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([a, b]), onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(2);
	});
});
