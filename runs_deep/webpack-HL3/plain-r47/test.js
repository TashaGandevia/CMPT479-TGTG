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

	it("calls enter, leaf, and exit in the right order", () => {
		const a = { id: "a" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push(["left", stack.length]),
			stack => events.push(["enter", stack.length]),
			stack => events.push(["exit", stack.length])
		);
		expect(events).toEqual([
			["enter", 1],
			["left", 1],
			["exit", 1]
		]);
	});

	it("recurses into nested patterns and builds a stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const events = [];
		const ids = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push("left:" + ids(stack)),
			stack => events.push("enter:" + ids(stack)),
			stack => events.push("exit:" + ids(stack))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"left:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"enter:a.d",
			"left:a.d",
			"exit:a.d",
			"exit:a"
		]);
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
		const a = { pattern: [{ id: 1 }] };
		expect(() =>
			traverseDestructuringAssignmentProperties([a])
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a" };
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enterNode);
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exitNode
		);
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		const a = { pattern: [{ id: 1 }, { id: 2 }] };
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses a provided initial stack as prefix", () => {
		const base = { id: "base" };
		const a = { id: "a" };
		const stack = [base];
		let captured;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				captured = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(captured).toEqual([base, a]);
		expect(stack).toEqual([base]);
	});

	it("supports Set iterables for properties and patterns", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: new Set([inner]) };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([outer]), onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
	});
});
