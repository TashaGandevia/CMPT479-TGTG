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

	it("calls enterNode and exitNode for each property in order", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => events.push(["leaf", stack.map(p => p.id)]),
			stack => events.push(["enter", stack.map(p => p.id)]),
			stack => events.push(["exit", stack.map(p => p.id)])
		);
		expect(events).toEqual([
			["enter", ["a"]],
			["leaf", ["a"]],
			["exit", ["a"]],
			["enter", ["b"]],
			["leaf", ["b"]],
			["exit", ["b"]]
		]);
	});

	it("recurses into nested patterns and does not call onLeftNode for non-leaf properties", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push(["leaf", stack.map(p => p.id).join(".")]),
			stack => events.push(["enter", stack.map(p => p.id).join(".")]),
			stack => events.push(["exit", stack.map(p => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "a"],
			["enter", "a.b"],
			["enter", "a.b.c"],
			["leaf", "a.b.c"],
			["exit", "a.b.c"],
			["exit", "a.b"],
			["exit", "a"]
		]);
	});

	it("handles siblings at multiple levels", () => {
		const props = [
			{ id: "x", pattern: [{ id: "y" }, { id: "z" }] },
			{ id: "w" }
		];
		const leaves = [];
		traverseDestructuringAssignmentProperties(props, stack =>
			leaves.push(stack.map(p => p.id).join("/"))
		);
		expect(leaves).toEqual(["x/y", "x/z", "w"]);
	});

	it("treats an empty pattern array as a pattern (truthy) and does not call onLeftNode", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("passes the same stack array instance to all callbacks and leaves it empty at the end", () => {
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		traverseDestructuringAssignmentProperties(props, record, record, record);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided initial stack and preserves its existing entries", () => {
		const base = { id: "base" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "a" }],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("works with only exitNode provided", () => {
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a" }, { id: "b" }],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("works with only enterNode provided on nested patterns", () => {
		const names = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }],
			undefined,
			stack => names.push(stack.length)
		);
		expect(names).toEqual([1, 2]);
	});
});
