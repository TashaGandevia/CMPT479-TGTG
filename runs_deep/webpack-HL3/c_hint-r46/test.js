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

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and keeps the full stack", () => {
		const leaf1 = { id: "leaf1" };
		const leaf2 = { id: "leaf2" };
		const inner = { id: "inner", pattern: [leaf1] };
		const outer = { id: "outer", pattern: [inner, leaf2] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([outer], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([
			["outer", "inner", "leaf1"],
			["outer", "leaf2"]
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
	});

	it("calls enterNode and exitNode in the right order", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const sibling = { id: "sibling" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[parent, sibling],
			stack => events.push("left:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:parent",
			"enter:parent.leaf",
			"left:parent.leaf",
			"exit:parent.leaf",
			"exit:parent",
			"enter:sibling",
			"left:sibling",
			"exit:sibling"
		]);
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
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[parent],
			undefined,
			enterNode,
			undefined
		);
		expect(enterNode).toHaveBeenCalledTimes(2);
		traverseDestructuringAssignmentProperties(
			[parent],
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});

	it("empties the stack after traversal", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[parent],
			() => {},
			() => {},
			() => {},
			stack
		);
		expect(stack).toEqual([]);
	});

	it("preserves existing items in a provided stack", () => {
		const base = { id: "base" };
		const leaf = { id: "leaf" };
		const stack = [base];
		let captured;
		traverseDestructuringAssignmentProperties(
			[leaf],
			s => {
				captured = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(captured).toEqual([base, leaf]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const leaf = { id: "leaf" };
		const stacks = new Set();
		traverseDestructuringAssignmentProperties(
			[leaf],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
	});

	it("treats a property with an empty pattern array as a non-leaf", () => {
		const prop = { id: "p", pattern: [] };
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[prop],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});
});
