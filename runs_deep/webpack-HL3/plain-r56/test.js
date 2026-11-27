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

	it("works when all callbacks are omitted", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() => traverseDestructuringAssignmentProperties([a])).not.toThrow();
	});

	it("traverses nested patterns with the full stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const e = { id: "e" };
		const leaves = [];
		const entered = [];
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[a, e],
			stack => leaves.push(stack.map(p => p.id).join(".")),
			stack => entered.push(stack.map(p => p.id).join(".")),
			stack => exited.push(stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a.b.c", "a.d", "e"]);
		expect(entered).toEqual(["a", "a.b", "a.b.c", "a.d", "e"]);
		expect(exited).toEqual(["a.b.c", "a.b", "a.d", "a", "e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toContain(leaf);
	});

	it("calls enter, leaf and exit in order", () => {
		const calls = [];
		const a = { id: "a" };
		traverseDestructuringAssignmentProperties(
			[a],
			() => calls.push("leaf"),
			() => calls.push("enter"),
			() => calls.push("exit")
		);
		expect(calls).toEqual(["enter", "leaf", "exit"]);
	});

	it("empties the stack after traversal and shares the same stack", () => {
		const stacks = new Set();
		const stack = [];
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves existing items in a provided stack", () => {
		const root = { id: "root" };
		const stack = [root];
		const a = { id: "a" };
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

	it("supports iterables such as Sets", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([a, b]), onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(2);
	});

	it("traverses nested patterns given as Sets", () => {
		const c = { id: "c" };
		const a = { id: "a", pattern: new Set([c]) };
		const seen = [];
		traverseDestructuringAssignmentProperties(new Set([a]), stack =>
			seen.push(stack.map(p => p.id).join("."))
		);
		expect(seen).toEqual(["a.c"]);
	});
});
