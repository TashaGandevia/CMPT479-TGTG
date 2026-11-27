const traverse = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("returns undefined", () => {
		expect(traverse([])).toBeUndefined();
		expect(traverse([{ id: "a" }])).toBeUndefined();
	});

	it("does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("does not throw when no callbacks are given", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() => traverse(props)).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and only calls onLeftNode for leaves", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const seen = [];
		traverse([a, b], stack => seen.push(stack.map(p => p.id)));
		expect(seen).toEqual([["a"], ["b", "c"], ["b", "d"]]);
	});

	it("calls enterNode and exitNode in the right order, for all nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a" };
		const events = [];
		traverse(
			[a, b],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"leaf:a",
			"exit:a",
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b"
		]);
	});

	it("works with only enterNode", () => {
		const enter = jest.fn(stack => stack.length);
		traverse([{ id: "a", pattern: [{ id: "b" }] }], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const ids = [];
		traverse(
			[{ id: "a", pattern: [{ id: "b" }] }],
			undefined,
			undefined,
			stack => ids.push(stack.map(p => p.id).join("."))
		);
		expect(ids).toEqual(["a.b", "a"]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeft = jest.fn();
		traverse([{ id: "a", pattern: [] }], onLeft);
		expect(onLeft).not.toHaveBeenCalled();
	});

	it("treats a node with an empty pattern array as a non-leaf", () => {
		// empty array is truthy
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverse([{ id: "a", pattern: [] }], onLeft, enter);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});

	it("uses and restores a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const seen = [];
		traverse([{ id: "a" }], s => seen.push(s.map(p => p.id)), undefined, undefined, stack);
		expect(seen).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("leaves the default stack empty after traversal (same stack instance passed to callbacks)", () => {
		const stacks = new Set();
		traverse(
			[{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
		const [stack] = [...stacks];
		expect(stack).toHaveLength(0);
	});

	it("handles deeply nested patterns", () => {
		const leaf = { id: "e" };
		const props = [
			{ id: "a", pattern: [{ id: "b", pattern: [{ id: "c", pattern: [{ id: "d", pattern: [leaf] }] }] }] }
		];
		const seen = [];
		traverse(props, s => seen.push(s.map(p => p.id).join("")));
		expect(seen).toEqual(["abcde"]);
	});

	it("passes the actual property objects in the stack", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		let captured;
		traverse([outer], s => {
			captured = [...s];
		});
		expect(captured[0]).toBe(outer);
		expect(captured[1]).toBe(inner);
	});
});
