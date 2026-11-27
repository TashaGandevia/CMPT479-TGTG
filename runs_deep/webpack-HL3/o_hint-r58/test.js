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

	it("calls onLeftNode for leaf properties with stack containing the property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push(stack.slice()));
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and keeps ancestors in the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: new Set([c, d]) };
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

	it("calls enter, leaf and exit in the right order", () => {
		const leaf = { id: "leaf" };
		const root = { id: "root", pattern: [leaf] };
		const events = [];
		traverse(
			[root],
			stack => events.push(`left:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join(".")}`)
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
		const leaf = { id: "leaf" };
		const root = { id: "root", pattern: [leaf] };
		const onLeft = jest.fn();
		traverse([root], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([root, leaf]);
	});

	it("works with optional callbacks missing", () => {
		const leaf = { id: "leaf" };
		const root = { id: "root", pattern: [leaf] };
		expect(() => traverse([root])).not.toThrow();
		expect(() => traverse([root], undefined, undefined, undefined)).not.toThrow();
		const enter = jest.fn();
		traverse([root], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		traverse([root], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array to callbacks and empties it afterwards", () => {
		const leaf = { id: "leaf" };
		const root = { id: "root", pattern: [leaf] };
		const stacks = new Set();
		const cb = stack => stacks.add(stack);
		traverse([root], cb, cb, cb);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and restores it", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverse([a], s => seen.push(s.slice()), undefined, undefined, stack);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("handles deep nesting", () => {
		let node = { id: "n0" };
		for (let i = 1; i < 50; i++) node = { id: `n${i}`, pattern: [node] };
		let depth = -1;
		traverse([node], stack => {
			depth = stack.length;
		});
		expect(depth).toBe(50);
	});

	it("exit is called for each node with stack matching enter", () => {
		const b = { id: "b" };
		const c = { id: "c" };
		const a = { id: "a", pattern: [b, c] };
		const entered = [];
		const exited = [];
		traverse(
			[a],
			undefined,
			s => entered.push(s.length),
			s => exited.push(s.length)
		);
		expect(entered).toEqual([1, 2, 2]);
		expect(exited).toEqual([2, 2, 1]);
	});
});
