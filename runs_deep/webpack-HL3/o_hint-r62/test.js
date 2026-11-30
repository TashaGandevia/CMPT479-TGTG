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

	it("traverses nested patterns and only calls onLeftNode for leaves", () => {
		const leaf1 = { id: "x" };
		const leaf2 = { id: "y" };
		const mid = { id: "m", pattern: [leaf1] };
		const root = { id: "r", pattern: [mid, leaf2] };
		const seen = [];
		traverse([root], stack => seen.push(stack.map(p => p.id)));
		expect(seen).toEqual([
			["r", "m", "x"],
			["r", "y"]
		]);
	});

	it("calls enterNode and exitNode in the right order", () => {
		const leaf = { id: "leaf" };
		const root = { id: "root", pattern: [leaf] };
		const events = [];
		traverse(
			[root],
			stack => events.push("left:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:root",
			"enter:root.leaf",
			"left:root.leaf",
			"exit:root.leaf",
			"exit:root"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		const root = { id: "root", pattern: [] };
		traverse([root], onLeft);
		expect(onLeft).not.toHaveBeenCalled();
	});

	it("works with optional callbacks omitted", () => {
		const root = { id: "root", pattern: [{ id: "a" }] };
		expect(() => traverse([root])).not.toThrow();
		expect(() => traverse([root], undefined, undefined, undefined)).not.toThrow();
		const enter = jest.fn();
		traverse([root], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		traverse([root], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and restores a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverse([a], s => seen.push(s.map(p => p.id)), undefined, undefined, stack);
		expect(seen).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array to all callbacks and leaves it empty", () => {
		const root = { id: "root", pattern: [{ id: "a" }] };
		const stacks = new Set();
		const collect = s => stacks.add(s);
		traverse([root], collect, collect, collect);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("handles multiple siblings with deep nesting", () => {
		const d = { id: "d" };
		const c = { id: "c", pattern: [d] };
		const b = { id: "b", pattern: [c] };
		const e = { id: "e" };
		const entered = [];
		const exited = [];
		const leaves = [];
		traverse(
			[b, e],
			s => leaves.push(s.map(p => p.id).join("")),
			s => entered.push(s.length),
			s => exited.push(s.length)
		);
		expect(leaves).toEqual(["bcd", "e"]);
		expect(entered).toEqual([1, 2, 3, 1]);
		expect(exited).toEqual([3, 2, 1, 1]);
	});
});
