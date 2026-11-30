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
		expect(onLeftNode.mock.calls[0][0]).toEqual([]);
	});

	it("calls enter, leaf and exit in the right order", () => {
		const a = { id: "a" };
		const order = [];
		traverseDestructuringAssignmentProperties(
			[a],
			() => order.push("leaf"),
			() => order.push("enter"),
			() => order.push("exit")
		);
		expect(order).toEqual(["enter", "leaf", "exit"]);
	});

	it("works without any callbacks", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		expect(() => traverseDestructuringAssignmentProperties([a])).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([a], undefined, undefined, undefined)
		).not.toThrow();
	});

	it("works with only exitNode", () => {
		const a = { id: "a" };
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exitNode
		);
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

	it("leaves the default stack empty after traversal (shared stack reference)", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const stacks = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.push(s),
			s => stacks.push(s)
		);
		// same stack array is passed to all calls, and is emptied at the end
		expect(stacks.length).toBe(2);
		expect(stacks[0]).toBe(stacks[1]);
		expect(stacks[0]).toEqual([]);
	});

	it("iterates over Sets of properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const ids = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), stack =>
			ids.push(stack[stack.length - 1].id)
		);
		expect(ids).toEqual(["a", "b"]);
	});

	it("handles deeply nested patterns", () => {
		const e = { id: "e" };
		const d = { id: "d", pattern: [e] };
		const c = { id: "c", pattern: [d] };
		const b = { id: "b", pattern: [c] };
		let depth = 0;
		traverseDestructuringAssignmentProperties([b], stack => {
			depth = stack.length;
		});
		expect(depth).toBe(4);
	});
});
