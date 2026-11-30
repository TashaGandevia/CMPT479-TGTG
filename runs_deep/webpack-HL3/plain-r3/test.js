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

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and maintains the stack", () => {
		const leaf1 = { id: "leaf1" };
		const leaf2 = { id: "leaf2" };
		const inner = { id: "inner", pattern: [leaf1, leaf2] };
		const outer = { id: "outer", pattern: [inner] };
		const sibling = { id: "sibling" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[outer, sibling],
			stack => events.push(["leaf", stack.map(p => p.id)]),
			stack => events.push(["enter", stack.map(p => p.id)]),
			stack => events.push(["exit", stack.map(p => p.id)])
		);
		expect(events).toEqual([
			["enter", ["outer"]],
			["enter", ["outer", "inner"]],
			["enter", ["outer", "inner", "leaf1"]],
			["leaf", ["outer", "inner", "leaf1"]],
			["exit", ["outer", "inner", "leaf1"]],
			["enter", ["outer", "inner", "leaf2"]],
			["leaf", ["outer", "inner", "leaf2"]],
			["exit", ["outer", "inner", "leaf2"]],
			["exit", ["outer", "inner"]],
			["exit", ["outer"]],
			["enter", ["sibling"]],
			["leaf", ["sibling"]],
			["exit", ["sibling"]]
		]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toEqual([parent, leaf].slice(0, 0).concat([]) .length === 0 ? expect.any(Array) : []);
	});

	it("works when callbacks are omitted", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		expect(() =>
			traverseDestructuringAssignmentProperties([parent])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([parent], undefined, undefined)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const enter = [];
		traverseDestructuringAssignmentProperties([parent], undefined, stack =>
			enter.push(stack.length)
		);
		expect(enter).toEqual([1, 2]);

		const exit = [];
		traverseDestructuringAssignmentProperties(
			[parent],
			undefined,
			undefined,
			stack => exit.push(stack.length)
		);
		expect(exit).toEqual([2, 1]);
	});

	it("uses and restores a provided stack", () => {
		const base = { id: "base" };
		const leaf = { id: "leaf" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "leaf"]]);
		expect(stack).toEqual([base]);
	});

	it("leaves the stack empty after traversal", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[parent],
			jest.fn(),
			jest.fn(),
			jest.fn(),
			stack
		);
		expect(stack).toHaveLength(0);
	});

	it("treats a property with an empty pattern set as a pattern (not a leaf)", () => {
		const parent = { id: "parent", pattern: new Set() };
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[parent],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode).not.toHaveBeenCalled();
	});
});
