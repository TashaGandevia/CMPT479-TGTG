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

	it("traverses nested patterns and maintains the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const leaves = [];
		const entered = [];
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => leaves.push(stack.map(p => p.id).join(".")),
			stack => entered.push(stack.map(p => p.id).join(".")),
			stack => exited.push(stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a", "b.c", "b.d"]);
		expect(entered).toEqual(["a", "b", "b.c", "b.d"]);
		expect(exited).toEqual(["a", "b.c", "b.d", "b"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toBeDefined();
	});

	it("works without any callbacks", () => {
		const p = { id: "p", pattern: [{ id: "q" }] };
		expect(() =>
			traverseDestructuringAssignmentProperties([p])
		).not.toThrow();
	});

	it("works with only some callbacks provided", () => {
		const p = { id: "p" };
		const enterNode = jest.fn();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				[p],
				undefined,
				enterNode,
				undefined
			)
		).not.toThrow();
		expect(enterNode).toHaveBeenCalledTimes(1);

		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[p],
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("passes the same stack array and empties it afterwards", () => {
		const stacks = new Set();
		const p = { id: "p", pattern: [{ id: "q" }] };
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[p],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
		const root = { id: "root" };
		const p = { id: "p" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[p],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[root, p]]);
		expect(stack).toEqual([root]);
	});

	it("calls callbacks in order enter, leaf, exit", () => {
		const calls = [];
		const p = { id: "p" };
		traverseDestructuringAssignmentProperties(
			[p],
			() => calls.push("leaf"),
			() => calls.push("enter"),
			() => calls.push("exit")
		);
		expect(calls).toEqual(["enter", "leaf", "exit"]);
	});

	it("handles deeply nested patterns", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		let depth = 0;
		traverseDestructuringAssignmentProperties([a], stack => {
			depth = stack.length;
		});
		expect(depth).toBe(3);
	});
});
