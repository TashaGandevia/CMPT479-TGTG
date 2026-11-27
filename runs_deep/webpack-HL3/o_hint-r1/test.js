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

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and maintains the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		traverse([a, e], stack => leaves.push(stack.map(p => p.id)));
		expect(leaves).toEqual([
			["a", "b", "c"],
			["a", "b", "d"],
			["e"]
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeft = jest.fn();
		traverse([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(p => p.id)).toEqual(["outer", "inner"]);
	});

	it("calls enter and exit in the correct order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a" };
		const events = [];
		traverse(
			[b, a],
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
			"enter:a",
			"leaf:a",
			"exit:a"
		]);
	});

	it("works with only enterNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		expect(() => traverse([a], undefined, enter)).not.toThrow();
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const exit = jest.fn();
		expect(() => traverse([a], undefined, undefined, exit)).not.toThrow();
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("works without any callbacks", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() => traverse([a])).not.toThrow();
	});

	it("uses a shared stack that is empty after traversal", () => {
		const stack = [];
		const stacks = new Set();
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverse([a], s => stacks.add(s), s => stacks.add(s), s => stacks.add(s), stack);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves existing contents of a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverse([a], s => seen.push(s.map(p => p.id)), undefined, undefined, stack);
		expect(seen).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("treats an empty pattern array as a pattern (truthy), no leaf call", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with any iterable of properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const onLeft = jest.fn();
		traverse(new Set([a, b]), onLeft);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});
});
