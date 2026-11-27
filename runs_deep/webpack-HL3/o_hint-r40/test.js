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

	it("does not throw when no callbacks are provided", () => {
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

	it("traverses nested patterns and tracks the stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b] };
		const events = [];
		const ids = stack => stack.map(p => p.id).join(".");
		traverse(
			[a, d],
			stack => events.push(`leaf ${ids(stack)}`),
			stack => events.push(`enter ${ids(stack)}`),
			stack => events.push(`exit ${ids(stack)}`)
		);
		expect(events).toEqual([
			"enter a",
			"enter a.b",
			"enter a.b.c",
			"leaf a.b.c",
			"exit a.b.c",
			"exit a.b",
			"exit a",
			"enter d",
			"leaf d",
			"exit d"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		traverse([{ id: "a", pattern: [] }], onLeft);
		expect(onLeft).not.toHaveBeenCalled();
	});

	it("treats a property with empty pattern array as having a pattern", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([{ id: "a", pattern: [] }], undefined, enter, exit);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with only enterNode or only exitNode", () => {
		const enter = jest.fn();
		traverse([{ id: "a", pattern: [{ id: "b" }] }], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverse([{ id: "a", pattern: [{ id: "b" }] }], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and restores a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverse([a], stack_ => seen.push([...stack_]), undefined, undefined, stack);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		traverse(
			[{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const instances = new Set();
		const record = s => instances.add(s);
		traverse([{ id: "a", pattern: [{ id: "b" }] }], record, record, record);
		expect(instances.size).toBe(1);
	});
});
