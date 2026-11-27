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

	it("traverses nested patterns and only calls onLeftNode on leaves", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const e = { id: "e" };
		const a = { id: "a", pattern: [b, e] };
		const leaves = [];
		traverse([a], stack => leaves.push(stack.map(p => p.id)));
		expect(leaves).toEqual([
			["a", "b", "c"],
			["a", "b", "d"],
			["a", "e"]
		]);
	});

	it("calls enterNode and exitNode in the right order for all nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const events = [];
		traverse(
			[b, d],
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
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("works with only some callbacks provided", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		expect(() => traverse([a], undefined, enter)).not.toThrow();
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		expect(() => traverse([a], undefined, undefined, exit)).not.toThrow();
		expect(exit).toHaveBeenCalledTimes(2);

		const onLeft = jest.fn();
		expect(() => traverse([a], onLeft)).not.toThrow();
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("uses the provided stack and leaves it restored", () => {
		const pre = { id: "pre" };
		const stack = [pre];
		const a = { id: "a" };
		let seen;
		traverse([a], s => {
			seen = [...s];
			expect(s).toBe(stack);
		}, undefined, undefined, stack);
		expect(seen).toEqual([pre, a]);
		expect(stack).toEqual([pre]);
	});

	it("leaves the stack empty after traversal (same array passed to callbacks)", () => {
		const stacks = new Set();
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverse(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
