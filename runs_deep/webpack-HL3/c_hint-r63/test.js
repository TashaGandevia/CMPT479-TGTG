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

	it("traverses nested patterns with the full stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const e = { id: "e" };
		const a = { id: "a", pattern: [b] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(s => s.id));
		});
		expect(leaves).toEqual([["a", "b", "c"], ["a", "b", "d"], ["e"]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push(`leaf:${stack.map(s => s.id).join(".")}`),
			stack => events.push(`enter:${stack.map(s => s.id).join(".")}`),
			stack => events.push(`exit:${stack.map(s => s.id).join(".")}`)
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
		const properties = [{ pattern: [{}] }, {}];
		expect(() =>
			traverseDestructuringAssignmentProperties(properties)
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				properties,
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only enterNode", () => {
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ pattern: [{}, {}] }],
			undefined,
			enterNode
		);
		expect(enterNode).toHaveBeenCalledTimes(3);
	});

	it("works with only exitNode", () => {
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ pattern: [{}, {}] }],
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(3);
	});

	it("uses and restores a provided stack", () => {
		const existing = { id: "root" };
		const stack = [existing];
		const lengths = [];
		const a = { id: "a" };
		traverseDestructuringAssignmentProperties(
			[a],
			s => lengths.push(s.map(x => x.id)),
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([["root", "a"]]);
		expect(stack).toEqual([existing]);
	});

	it("leaves the stack empty after traversal and passes the same stack instance", () => {
		const stacks = new Set();
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("treats a property with an empty pattern array as a non-leaf", () => {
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

	it("pops the stack correctly even across siblings at multiple depths", () => {
		const depths = [];
		const tree = [
			{ id: 1, pattern: [{ id: 2, pattern: [{ id: 3 }] }, { id: 4 }] },
			{ id: 5 }
		];
		traverseDestructuringAssignmentProperties(tree, s =>
			depths.push(s.map(x => x.id))
		);
		expect(depths).toEqual([[1, 2, 3], [1, 4], [5]]);
	});
});
