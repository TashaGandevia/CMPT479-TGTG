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
		expect(() =>
			traverse([{ id: "a" }, { id: "b", pattern: new Set([{ id: "c" }]) }])
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns in order with enter/leaf/exit events", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const e = { id: "e" };
		const a = { id: "a", pattern: [b] };
		const events = [];
		const snap = stack => stack.map(p => p.id).join(".");
		traverse(
			[a, e],
			stack => events.push("leaf " + snap(stack)),
			stack => events.push("enter " + snap(stack)),
			stack => events.push("exit " + snap(stack))
		);
		expect(events).toEqual([
			"enter a",
			"enter a.b",
			"enter a.b.c",
			"leaf a.b.c",
			"exit a.b.c",
			"enter a.b.d",
			"leaf a.b.d",
			"exit a.b.d",
			"exit a.b",
			"exit a",
			"enter e",
			"leaf e",
			"exit e"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverse([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([]);
	});

	it("works with only enterNode", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const enter = jest.fn();
		traverse([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const ids = [];
		traverse([a], undefined, undefined, stack =>
			ids.push(stack[stack.length - 1].id)
		);
		expect(ids).toEqual(["b", "a"]);
	});

	it("passes the same stack array to all callbacks and empties it at the end", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const stacks = new Set();
		const rec = stack => stacks.add(stack);
		traverse([a], rec, rec, rec);
		expect(stacks.size).toBe(1);
		const [stack] = [...stacks];
		expect(stack).toEqual([]);
	});

	it("uses a provided stack as a prefix and restores it", () => {
		const prefix = { id: "p" };
		const stack = [prefix];
		const a = { id: "a" };
		const seen = [];
		traverse([a], s => seen.push([...s]), undefined, undefined, stack);
		expect(seen).toEqual([[prefix, a]]);
		expect(stack).toEqual([prefix]);
	});

	it("supports iterable patterns such as Sets", () => {
		const c = { id: "c" };
		const a = { id: "a", pattern: new Set([c]) };
		const seen = [];
		traverse([a], s => seen.push(s.map(p => p.id)));
		expect(seen).toEqual([["a", "c"]]);
	});

	it("treats a property with an empty pattern as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
