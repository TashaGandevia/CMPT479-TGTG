const traverse = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("returns undefined", () => {
		expect(traverse([])).toBeUndefined();
		expect(traverse([{ id: "a" }])).toBeUndefined();
	});

	it("does nothing for an empty properties array", () => {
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

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("calls enter, leaf, exit in order for flat properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const events = [];
		traverse(
			[a, b],
			s => events.push(["leaf", s.map(p => p.id).join(".")]),
			s => events.push(["enter", s.map(p => p.id).join(".")]),
			s => events.push(["exit", s.map(p => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "a"],
			["leaf", "a"],
			["exit", "a"],
			["enter", "b"],
			["leaf", "b"],
			["exit", "b"]
		]);
	});

	it("recurses into nested patterns and builds up the stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const events = [];
		const fmt = s => s.map(p => p.id).join(".");
		traverse(
			[a],
			s => events.push("leaf:" + fmt(s)),
			s => events.push("enter:" + fmt(s)),
			s => events.push("exit:" + fmt(s))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverse([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([parent, leaf]);
	});

	it("handles siblings after nested patterns (stack is popped)", () => {
		const x = { id: "x" };
		const a = { id: "a", pattern: [x] };
		const b = { id: "b" };
		const leaves = [];
		traverse([a, b], s => leaves.push(s.map(p => p.id).join(".")));
		expect(leaves).toEqual(["a.x", "b"]);
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		traverse([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverse([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array to all callbacks and empties it at the end", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverse([{ id: "a", pattern: [{ id: "b" }] }], record, record, record);
		expect(stacks.size).toBe(1);
		const [stack] = [...stacks];
		expect(stack).toEqual([]);
	});

	it("uses a provided stack and keeps its existing contents", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverse([a], s => seen.push([...s]), undefined, undefined, stack);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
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
