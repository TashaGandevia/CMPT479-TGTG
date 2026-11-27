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

	it("does not throw when all callbacks are omitted", () => {
		const props = [{ id: "a" }, { id: "b", pattern: new Set([{ id: "c" }]) }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const e = { id: "e" };
		const a = { id: "a", pattern: [b, e] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.b.d", "a.e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0][1]).toBe(leaf);
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, a],
			stack => events.push("leaf:" + stack.map(p => p.id).join("")),
			stack => events.push("enter:" + stack.map(p => p.id).join("")),
			stack => events.push("exit:" + stack.map(p => p.id).join(""))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:bc",
			"leaf:bc",
			"exit:bc",
			"exit:b",
			"enter:a",
			"leaf:a",
			"exit:a"
		]);
	});

	it("works with only enterNode provided", () => {
		const a = { id: "a" };
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enterNode);
		expect(enterNode).toHaveBeenCalledTimes(1);
	});

	it("works with only exitNode provided", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array instance to all callbacks and empties it afterwards", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const stacks = new Set();
		const external = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			external
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(external)).toBe(true);
		expect(external).toEqual([]);
	});

	it("preserves existing items in a provided stack", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		let captured;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				captured = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(captured).toEqual([root, a]);
		expect(stack).toEqual([root]);
	});

	it("accepts any iterable as properties (e.g. Set)", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([a, b]), onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(2);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});
});
