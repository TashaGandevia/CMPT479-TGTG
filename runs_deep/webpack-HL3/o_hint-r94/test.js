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
		const a = { id: "a", pattern: [b, d] };
		const events = [];
		const ids = stack => stack.map(p => p.id).join(".");
		traverse(
			[a],
			stack => events.push("leaf:" + ids(stack)),
			stack => events.push("enter:" + ids(stack)),
			stack => events.push("exit:" + ids(stack))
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
		traverse([{ id: "a", pattern: [{ id: "b" }] }], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(p => p.id)).toEqual(["a", "b"]);
	});

	it("works with only enterNode", () => {
		const enter = jest.fn(stack => stack.length);
		traverse([{ id: "a", pattern: [{ id: "b" }] }], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const exit = jest.fn();
		traverse([{ id: "a", pattern: [{ id: "b" }] }], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array to all callbacks and empties it afterwards", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		const custom = [];
		traverse([{ id: "a", pattern: [{ id: "b" }] }], record, record, record, custom);
		expect(stacks.size).toBe(1);
		expect(stacks.has(custom)).toBe(true);
		expect(custom).toEqual([]);
	});

	it("preserves existing contents of a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const seen = [];
		traverse([{ id: "a" }], s => seen.push(s.map(p => p.id)), undefined, undefined, stack);
		expect(seen).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverse([{ id: "a", pattern: [] }], onLeft, enter);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});

	it("supports any iterable for properties", () => {
		const onLeft = jest.fn();
		traverse(new Set([{ id: "x" }, { id: "y" }]), onLeft);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});
});
