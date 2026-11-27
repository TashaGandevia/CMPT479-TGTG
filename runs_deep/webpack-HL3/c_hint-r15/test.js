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

	it("does not throw when no callbacks are given", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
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

	it("recurses into patterns and does not call onLeftNode for non-leaf nodes", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const seen = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([
			["a", "b", "c"],
			["a", "b", "d"]
		]);
	});

	it("calls enter, leaf and exit in the correct order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const e = { id: "e" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, e],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b",
			"enter:e",
			"leaf:e",
			"exit:e"
		]);
	});

	it("works with only enterNode", () => {
		const enterNode = jest.fn();
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties([a], undefined, enterNode);
		expect(enterNode).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const exitNode = jest.fn();
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});

	it("empties the stack after traversal and uses a shared stack instance", () => {
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stack = [];
		traverseDestructuringAssignmentProperties([a], record, record, record, stack);
		expect(stack).toEqual([]);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
	});

	it("uses a provided initial stack as a prefix", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const seen = [];
		const stack = [root];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([root]);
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

	it("handles sibling traversal with correct stack depth", () => {
		const depths = [];
		const props = [
			{ id: "a", pattern: [{ id: "a1" }, { id: "a2" }] },
			{ id: "b" }
		];
		traverseDestructuringAssignmentProperties(props, stack =>
			depths.push(stack.length)
		);
		expect(depths).toEqual([2, 2, 1]);
	});
});
