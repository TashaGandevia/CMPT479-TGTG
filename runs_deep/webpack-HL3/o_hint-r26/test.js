const traverse = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("returns undefined and does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		expect(traverse([], onLeft, enter, exit)).toBeUndefined();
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
		const a = { id: "a" };
		const seen = [];
		traverse([a, b], stack => seen.push(stack.map(p => p.id).join(".")));
		expect(seen).toEqual(["a", "b.c", "b.d"]);
	});

	it("calls enter and exit in correct order for all nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a" };
		const events = [];
		const path = stack => stack.map(p => p.id).join(".");
		traverse(
			[b, a],
			stack => events.push(`leaf:${path(stack)}`),
			stack => events.push(`enter:${path(stack)}`),
			stack => events.push(`exit:${path(stack)}`)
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

	it("does not call onLeftNode for nodes with a pattern", () => {
		const b = { id: "b", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([b], onLeft, enter, exit);
		// pattern is an (empty) array, which is truthy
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
		expect(() => traverse(props, undefined, enter)).not.toThrow();
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		traverse(props, undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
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

	it("passes the same stack array instance to all callbacks and empties it at the end", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const stacks = new Set();
		const collect = s => stacks.add(s);
		traverse([a], collect, collect, collect);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("handles deeply nested patterns", () => {
		const e = { id: "e" };
		const d = { id: "d", pattern: [e] };
		const c = { id: "c", pattern: [d] };
		const b = { id: "b", pattern: [c] };
		const depths = [];
		traverse([b], stack => depths.push(stack.length));
		expect(depths).toEqual([4]);
	});
});
