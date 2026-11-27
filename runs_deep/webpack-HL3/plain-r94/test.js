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

	it("traverses nested patterns with a growing stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const leaves = [];
		const entered = [];
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => leaves.push(stack.map(p => p.id)),
			stack => entered.push(stack.map(p => p.id).join(".")),
			stack => exited.push(stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual([["a"], ["b", "c"], ["b", "d"]]);
		expect(entered).toEqual(["a", "b", "b.c", "b.d"]);
		expect(exited).toEqual(["a", "b.c", "b.d", "b"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toContain(leaf);
	});

	it("works without any callbacks", () => {
		const p = { pattern: [{}] };
		expect(() =>
			traverseDestructuringAssignmentProperties([p])
		).not.toThrow();
	});

	it("works with only exitNode", () => {
		const a = {};
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exitNode);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("uses and restores a provided stack", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[root, a]]);
		expect(stack).toEqual([root]);
	});

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		const p = { pattern: [{ pattern: [{}] }, {}] };
		traverseDestructuringAssignmentProperties([p], undefined, undefined, undefined, stack);
		expect(stack).toHaveLength(0);
	});

	it("calls enter before leaf and exit after leaf", () => {
		const a = {};
		const order = [];
		traverseDestructuringAssignmentProperties(
			[a],
			() => order.push("leaf"),
			() => order.push("enter"),
			() => order.push("exit")
		);
		expect(order).toEqual(["enter", "leaf", "exit"]);
	});

	it("handles Set iterables as patterns", () => {
		const x = { id: "x" };
		const parent = { pattern: new Set([x]) };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([parent]), onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
	});
});
