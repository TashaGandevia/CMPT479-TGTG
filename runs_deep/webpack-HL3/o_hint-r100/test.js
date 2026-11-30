const traverse = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("returns undefined", () => {
		expect(traverse([])).toBeUndefined();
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

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push(stack.slice()));
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and calls callbacks in order", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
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
			"enter:b.d",
			"leaf:b.d",
			"exit:b.d",
			"exit:b"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverse([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain(leaf);
	});

	it("works with only some callbacks provided", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		expect(() => traverse([a], undefined, enter)).not.toThrow();
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		expect(() => traverse([a], undefined, undefined, exit)).not.toThrow();
		expect(exit).toHaveBeenCalledTimes(2);
		expect(() => traverse([a])).not.toThrow();
	});

	it("uses and restores the provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverse([a], s => seen.push(s.slice()), null, null, stack);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("leaves the stack empty after traversal and shares one stack instance", () => {
		const stacks = new Set();
		const tree = [
			{ id: "a", pattern: [{ id: "b", pattern: [{ id: "c" }] }] },
			{ id: "d" }
		];
		let maxDepth = 0;
		traverse(
			tree,
			s => {
				stacks.add(s);
				maxDepth = Math.max(maxDepth, s.length);
			},
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
		const [stack] = [...stacks];
		expect(stack).toEqual([]);
		expect(maxDepth).toBe(3);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const p = { id: "p", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([p], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
