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
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns with a growing stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([["a", "b", "c"], ["a", "b", "d"], ["e"]]);
	});

	it("calls enterNode and exitNode in correct order, also for non-leaf nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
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
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses the same stack array and leaves it empty afterwards", () => {
		const stack = [];
		const arrays = new Set();
		traverseDestructuringAssignmentProperties(
			[{ pattern: [{}] }, {}],
			s => arrays.add(s),
			s => arrays.add(s),
			s => arrays.add(s),
			stack
		);
		expect(arrays.size).toBe(1);
		expect(arrays.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("respects a pre-populated stack passed in", () => {
		const root = { id: "root" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "x"]]);
		expect(stack).toEqual([root]);
	});

	it("passes the actual property objects on the stack", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		let captured;
		traverseDestructuringAssignmentProperties([parent], s => {
			captured = [...s];
		});
		expect(captured[0]).toBe(parent);
		expect(captured[1]).toBe(leaf);
	});

	it("treats an empty pattern array as a pattern (truthy) and not a leaf", () => {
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

	it("pops the stack between siblings", () => {
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[{ pattern: [{}, {}] }, {}],
			s => lengths.push(s.length)
		);
		expect(lengths).toEqual([2, 2, 1]);
	});
});
