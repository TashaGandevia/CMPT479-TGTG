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

	it("traverses in depth-first order with siblings", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const a = { id: "a", pattern: [x, y] };
		const z = { id: "z" };
		const order = [];
		traverseDestructuringAssignmentProperties(
			[a, z],
			stack => order.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => order.push("enter:" + stack.map(p => p.id).join(".")),
			stack => order.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(order).toEqual([
			"enter:a",
			"enter:a.x",
			"leaf:a.x",
			"exit:a.x",
			"enter:a.y",
			"leaf:a.y",
			"exit:a.y",
			"exit:a",
			"enter:z",
			"leaf:z",
			"exit:z"
		]);
	});

	it("leaves the stack empty after traversal and passes the same stack array", () => {
		const stacks = new Set();
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		const cb = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(props, cb, cb, cb);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing entries", () => {
		const base = { id: "base" };
		const a = { id: "a" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("treats an empty pattern array as a non-leaf (truthy) and skips onLeftNode", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with only enterNode for nested patterns", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});
});
