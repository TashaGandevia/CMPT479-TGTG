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
		const onLeftNode = jest.fn(stack => {
			seen.push(stack.slice());
		});
		traverseDestructuringAssignmentProperties([a, b], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(2);
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and keeps the stack of ancestors", () => {
		const leaf1 = { id: "leaf1" };
		const leaf2 = { id: "leaf2" };
		const inner = { id: "inner", pattern: [leaf2] };
		const outer = { id: "outer", pattern: [leaf1, inner] };
		const sibling = { id: "sibling" };

		const leafStacks = [];
		traverseDestructuringAssignmentProperties(
			[outer, sibling],
			stack => leafStacks.push(stack.map(p => p.id))
		);
		expect(leafStacks).toEqual([
			["outer", "leaf1"],
			["outer", "inner", "leaf2"],
			["sibling"]
		]);
	});

	it("calls enterNode and exitNode in order for every node", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[parent],
			stack => events.push("left:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:parent",
			"enter:parent.leaf",
			"left:parent.leaf",
			"exit:parent.leaf",
			"exit:parent"
		]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toEqual([parent, leaf]);
	});

	it("works when callbacks are omitted", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		expect(() => {
			traverseDestructuringAssignmentProperties([parent]);
		}).not.toThrow();
		expect(() => {
			traverseDestructuringAssignmentProperties([parent], undefined, undefined);
		}).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a" };
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enterNode);
		expect(enterNode).toHaveBeenCalledTimes(1);

		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("uses the provided stack and leaves it as it was after traversal", () => {
		const base = { id: "base" };
		const stack = [base];
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[parent],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "parent", "leaf"]]);
		expect(stack).toEqual([base]);
	});

	it("empties the default stack after traversal", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		let lastStack;
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			stack => {
				lastStack = stack;
			}
		);
		expect(lastStack).toEqual([]);
	});

	it("treats a property with an empty pattern as a non-leaf", () => {
		const empty = { id: "empty", pattern: new Set() };
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[empty],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("supports Set iterables", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([a, b]), onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(2);
	});
});
