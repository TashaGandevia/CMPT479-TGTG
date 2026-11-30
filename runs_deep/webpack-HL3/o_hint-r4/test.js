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
		const leaves = [];
		traverse([root], stack => leaves.push([...stack]));
		expect(leaves).toEqual([
			[root, mid, leaf1],
			[root, leaf2]
		]);
	});

	it("calls enterNode and exitNode in order for every node", () => {
		const leaf = { id: "leaf" };
		const root = { id: "root", pattern: [leaf] };
		const other = { id: "other" };
		const events = [];
		traverse(
			[root, other],
			stack => events.push("left:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:root",
			"enter:root.leaf",
			"left:root.leaf",
			"exit:root.leaf",
			"exit:root",
			"enter:other",
			"left:other",
			"exit:other"
		]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const root = { id: "root", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([root], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works when callbacks are omitted", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		expect(() => traverse(props)).not.toThrow();
		expect(() => traverse(props, undefined, undefined, undefined)).not.toThrow();
	});

	it("works with only some callbacks provided", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		const enter = jest.fn();
		const exit = jest.fn();
		traverse(props, undefined, enter);
		traverse(props, undefined, undefined, exit);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and restores a provided stack", () => {
		const prefix = { id: "prefix" };
		const stack = [prefix];
		const a = { id: "a" };
		const seen = [];
		traverse([a], s => seen.push([...s]), undefined, undefined, stack);
		expect(seen).toEqual([[prefix, a]]);
		expect(stack).toEqual([prefix]);
	});

	it("passes the same stack array to all callbacks and leaves it empty", () => {
		const root = { id: "root", pattern: [{ id: "leaf" }] };
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverse([root], record, record, record);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("pops the stack correctly between siblings", () => {
		const a = { id: "a", pattern: [{ id: "a1" }] };
		const b = { id: "b", pattern: [{ id: "b1" }] };
		const depths = [];
		traverse([a, b], undefined, s => depths.push(s.length));
		expect(depths).toEqual([1, 2, 1, 2]);
	});
});
