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
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		expect(() => traverse(props)).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns in order with correct stacks", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b] };
		const events = [];
		const snap = stack => stack.map(p => p.id).join(".");
		traverse(
			[a, d],
			stack => events.push(`leaf:${snap(stack)}`),
			stack => events.push(`enter:${snap(stack)}`),
			stack => events.push(`exit:${snap(stack)}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"exit:a",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeft = jest.fn();
		traverse([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain === undefined;
	});

	it("works with only enterNode", () => {
		const enter = jest.fn();
		traverse([{ id: "a", pattern: [{ id: "b" }] }], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const exit = jest.fn();
		traverse([{ id: "a", pattern: [{ id: "b" }] }], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array to all callbacks and leaves it empty afterwards", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		const userStack = [];
		traverse(
			[{ id: "a", pattern: [{ id: "b" }] }],
			record,
			record,
			record,
			userStack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(userStack)).toBe(true);
		expect(userStack).toEqual([]);
	});

	it("preserves existing items in a provided stack", () => {
		const base = { id: "base" };
		const a = { id: "a" };
		const stack = [base];
		const seen = [];
		traverse([a], s => seen.push([...s]), undefined, undefined, stack);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("treats an empty pattern array as a pattern (no leaf call)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([{ id: "a", pattern: [] }], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
