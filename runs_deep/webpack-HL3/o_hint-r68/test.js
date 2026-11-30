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

	it("does not throw when callbacks are omitted", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() => traverse(props)).not.toThrow();
		expect(() =>
			traverse(props, undefined, undefined, undefined)
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and calls events in order", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const events = [];
		const snap = stack => stack.map(p => p.id).join(".");
		traverse(
			[a, b],
			stack => events.push("leaf:" + snap(stack)),
			stack => events.push("enter:" + snap(stack)),
			stack => events.push("exit:" + snap(stack))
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

	it("does not call onLeftNode for nodes with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeft = jest.fn();
		traverse([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain(inner);
	});

	it("calls enter and exit for non-leaf nodes even without onLeftNode", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([outer], undefined, enter, exit);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array, which is empty after traversal", () => {
		const stacks = new Set();
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		const external = [];
		traverse(
			props,
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			external
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(external)).toBe(true);
		expect(external).toHaveLength(0);
	});

	it("preserves existing entries in a provided stack", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		const seen = [];
		traverse([a], s => seen.push([...s]), undefined, undefined, stack);
		expect(seen).toEqual([[root, a]]);
		expect(stack).toEqual([root]);
	});

	it("treats an empty pattern array as a non-leaf (truthy pattern)", () => {
		const p = { id: "p", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([p], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("handles deeply nested patterns with growing stack depth", () => {
		const leaf = { id: "3" };
		const tree = { id: "0", pattern: [{ id: "1", pattern: [{ id: "2", pattern: [leaf] }] }] };
		const depths = [];
		traverse([tree], s => depths.push(s.length));
		expect(depths).toEqual([4]);
	});

	it("works with any iterable of properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const onLeft = jest.fn();
		traverse(new Set([a, b]), onLeft);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});
});
