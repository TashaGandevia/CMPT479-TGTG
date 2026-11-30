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

	it("works with a Set of properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and maintains the stack", () => {
		const leaf1 = { id: "leaf1" };
		const leaf2 = { id: "leaf2" };
		const mid = { id: "mid", pattern: [leaf1, leaf2] };
		const top = { id: "top", pattern: [mid] };
		const other = { id: "other" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[top, other],
			stack => events.push(["leaf", stack.map(p => p.id)]),
			stack => events.push(["enter", stack.map(p => p.id)]),
			stack => events.push(["exit", stack.map(p => p.id)])
		);
		expect(events).toEqual([
			["enter", ["top"]],
			["enter", ["top", "mid"]],
			["enter", ["top", "mid", "leaf1"]],
			["leaf", ["top", "mid", "leaf1"]],
			["exit", ["top", "mid", "leaf1"]],
			["enter", ["top", "mid", "leaf2"]],
			["leaf", ["top", "mid", "leaf2"]],
			["exit", ["top", "mid", "leaf2"]],
			["exit", ["top", "mid"]],
			["exit", ["top"]],
			["enter", ["other"]],
			["leaf", ["other"]],
			["exit", ["other"]]
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toEqual([parent, leaf].slice(0, 0).concat([parent, leaf]));
	});

	it("works without any callbacks", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		expect(() =>
			traverseDestructuringAssignmentProperties([parent])
		).not.toThrow();
	});

	it("works with only enterNode", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const entered = [];
		traverseDestructuringAssignmentProperties([parent], undefined, stack =>
			entered.push(stack.map(p => p.id).join("."))
		);
		expect(entered).toEqual(["parent", "parent.leaf"]);
	});

	it("works with only exitNode", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[parent],
			undefined,
			undefined,
			stack => exited.push(stack.map(p => p.id).join("."))
		);
		expect(exited).toEqual(["parent.leaf", "parent"]);
	});

	it("uses the provided stack and leaves it as it was", () => {
		const base = { id: "base" };
		const stack = [base];
		const leaf = { id: "leaf" };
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

	it("leaves the default stack empty after traversal (same stack instance passed to callbacks)", () => {
		const stacks = new Set();
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		traverseDestructuringAssignmentProperties(
			[parent],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});
});
