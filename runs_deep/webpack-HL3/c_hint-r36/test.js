const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties array", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("does not throw when no callbacks are provided", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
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

	it("calls enterNode and exitNode for each property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			undefined,
			stack => events.push(["enter", stack.length, stack[stack.length - 1]]),
			stack => events.push(["exit", stack.length, stack[stack.length - 1]])
		);
		expect(events).toEqual([
			["enter", 1, a],
			["exit", 1, a],
			["enter", 1, b],
			["exit", 1, b]
		]);
	});

	it("recurses into nested patterns and does not call onLeftNode for non-leaf nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const leafStacks = [];
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => leafStacks.push([...stack]),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(leafStacks).toEqual([[a, b, c]]);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"exit:a"
		]);
	});

	it("calls callbacks in correct order: enter, leaf, exit", () => {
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

	it("handles siblings with mixed nesting", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const a = { id: "a", pattern: [x, y] };
		const b = { id: "b" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, b], stack =>
			leaves.push(stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a.x", "a.y", "b"]);
	});

	it("empties the stack after traversal when using a provided stack", () => {
		const stack = [];
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses an existing stack as a prefix", () => {
		const root = { id: "root" };
		const stack = [root];
		const a = { id: "a" };
		let seen;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				seen = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([root, a]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const a = { id: "a" };
		const arrays = new Set();
		const record = s => arrays.add(s);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(arrays.size).toBe(1);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
