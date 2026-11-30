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

	it("traverses nested patterns and maintains the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		traverse([a, e], stack => leaves.push(stack.map(p => p.id).join(".")));
		expect(leaves).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("calls enter, leaf and exit callbacks in the correct order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const events = [];
		const path = s => s.map(p => p.id).join(".");
		traverse(
			[b],
			s => events.push(`leaf:${path(s)}`),
			s => events.push(`enter:${path(s)}`),
			s => events.push(`exit:${path(s)}`)
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const onLeft = jest.fn();
		traverse([b], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("works with missing callbacks", () => {
		const b = { id: "b", pattern: [{ id: "c" }] };
		expect(() => traverse([b])).not.toThrow();
		expect(() => traverse([b], undefined, undefined, undefined)).not.toThrow();
		const enter = jest.fn();
		expect(() => traverse([b], undefined, enter)).not.toThrow();
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		expect(() => traverse([b], undefined, undefined, exit)).not.toThrow();
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and empties a provided stack", () => {
		const root = { id: "root" };
		const stack = [root];
		const a = { id: "a" };
		const seen = [];
		traverse([a], s => seen.push([...s]), undefined, undefined, stack);
		expect(seen).toEqual([[root, a]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack instance to all callbacks and leaves it empty", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverse([a], record, record, record);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("treats an empty pattern array as a pattern (truthy)", () => {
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
