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
		const calls = [];
		traverse([a, b], stack => calls.push([...stack]));
		expect(calls).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and tracks the stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const events = [];
		const ids = stack => stack.map(p => p.id).join(".");
		traverse(
			[a],
			stack => events.push(`leaf:${ids(stack)}`),
			stack => events.push(`enter:${ids(stack)}`),
			stack => events.push(`exit:${ids(stack)}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"enter:a.d",
			"leaf:a.d",
			"exit:a.d",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		traverse([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([outer, inner]);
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

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a" };
		const enter = jest.fn();
		traverse([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(1);
		const exit = jest.fn();
		traverse([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("uses and empties a provided stack", () => {
		const stack = [];
		const a = { id: "a" };
		let seen;
		traverse([a], stack2 => {
			seen = stack2;
		}, undefined, undefined, stack);
		expect(seen).toBe(stack);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const snapshots = [];
		traverse([a], s => snapshots.push([...s]), undefined, undefined, stack);
		expect(snapshots).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack instance to all callbacks", () => {
		const stacks = new Set();
		const rec = s => stacks.add(s);
		traverse([{ id: "a", pattern: [{ id: "b" }] }], rec, rec, rec);
		expect(stacks.size).toBe(1);
	});

	it("calls enter before leaf and exit after leaf", () => {
		const order = [];
		traverse(
			[{ id: "a" }],
			() => order.push("leaf"),
			() => order.push("enter"),
			() => order.push("exit")
		);
		expect(order).toEqual(["enter", "leaf", "exit"]);
	});
});
