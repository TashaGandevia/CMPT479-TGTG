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
		expect(() => traverseDestructuringAssignmentProperties([p])).not.toThrow();
	});

	it("works with only some callbacks", () => {
		const p = { id: "p" };
		const enterNode = jest.fn();
		expect(() =>
			traverseDestructuringAssignmentProperties([p], undefined, enterNode)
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

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		const p = { id: "p", pattern: [{ id: "q" }, { id: "r" }] };
		traverseDestructuringAssignmentProperties(
			[p],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses the provided initial stack as a prefix", () => {
		const root = { id: "root" };
		const stack = [root];
		const leaf = { id: "leaf" };
		let seen;
		traverseDestructuringAssignmentProperties(
			[leaf],
			s => {
				seen = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([root, leaf]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array to all callbacks", () => {
		const p = { id: "p" };
		const arrays = [];
		traverseDestructuringAssignmentProperties(
			[p],
			s => arrays.push(s),
			s => arrays.push(s),
			s => arrays.push(s)
		);
		expect(arrays).toHaveLength(3);
		expect(arrays[0]).toBe(arrays[1]);
		expect(arrays[1]).toBe(arrays[2]);
	});

	it("handles deeply nested patterns", () => {
		const leaf = { id: "leaf" };
		const l2 = { id: "l2", pattern: [leaf] };
		const l1 = { id: "l1", pattern: [l2] };
		let depth;
		traverseDestructuringAssignmentProperties([l1], stack => {
			depth = stack.length;
		});
		expect(depth).toBe(3);
	});

	it("calls callbacks in order for a single property", () => {
		const order = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			() => order.push("leaf"),
			() => order.push("enter"),
			() => order.push("exit")
		);
		expect(order).toEqual(["enter", "leaf", "exit"]);
	});
});
