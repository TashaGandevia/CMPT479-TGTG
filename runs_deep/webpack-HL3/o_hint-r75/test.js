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
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		traverse([a, e], stack => leaves.push(stack.map(p => p.id)));
		expect(leaves).toEqual([["a", "b", "c"], ["a", "b", "d"], ["e"]]);
	});

	it("calls enter and exit in the correct order", () => {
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

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		traverse([{ id: "a", pattern: [] }], onLeft);
		expect(onLeft).not.toHaveBeenCalled();
	});

	it("works with optional callbacks omitted", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		expect(() => traverse(props)).not.toThrow();
		expect(() => traverse(props, undefined, undefined, undefined)).not.toThrow();
		const enter = jest.fn();
		expect(() => traverse(props, undefined, enter)).not.toThrow();
		expect(enter).toHaveBeenCalledTimes(3);
		const exit = jest.fn();
		expect(() => traverse(props, undefined, undefined, exit)).not.toThrow();
		expect(exit).toHaveBeenCalledTimes(3);
	});

	it("uses and restores a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverse([a], s => seen.push([...s]), undefined, undefined, stack);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array to all callbacks and leaves it empty", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		const arrays = new Set();
		const record = s => arrays.add(s);
		traverse(props, record, record, record);
		expect(arrays.size).toBe(1);
		const [only] = [...arrays];
		expect(only).toEqual([]);
	});

	it("handles deeply nested patterns", () => {
		let leaf = { id: "leaf" };
		let node = leaf;
		for (let i = 0; i < 5; i++) node = { id: "n" + i, pattern: [node] };
		const depths = [];
		traverse([node], s => depths.push(s.length));
		expect(depths).toEqual([6]);
	});
});
