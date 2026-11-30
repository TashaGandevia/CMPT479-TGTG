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

	it("works without any callbacks", () => {
		const props = [{ id: "a" }, { id: "b", pattern: new Set([{ id: "c" }]) }];
		expect(() => traverse(props)).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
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
			s => events.push(["leaf", s.map(p => p.id)]),
			s => events.push(["enter", s.map(p => p.id)]),
			s => events.push(["exit", s.map(p => p.id)])
		);
		expect(events).toEqual([
			["enter", ["a"]],
			["leaf", ["a"]],
			["exit", ["a"]],
			["enter", ["b"]],
			["leaf", ["b"]],
			["exit", ["b"]]
		]);
	});

	it("recurses into nested patterns and does not call onLeftNode for non-leaf", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const d = { id: "d" };
		const events = [];
		traverse(
			[a, d],
			s => events.push(["leaf", s.map(p => p.id).join(".")]),
			s => events.push(["enter", s.map(p => p.id).join(".")]),
			s => events.push(["exit", s.map(p => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "a"],
			["enter", "a.b"],
			["enter", "a.b.c"],
			["leaf", "a.b.c"],
			["exit", "a.b.c"],
			["exit", "a.b"],
			["exit", "a"],
			["enter", "d"],
			["leaf", "d"],
			["exit", "d"]
		]);
	});

	it("supports nested patterns with multiple children", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const a = { id: "a", pattern: [x, y] };
		const leaves = [];
		traverse([a], s => leaves.push(s.map(p => p.id).join("/")));
		expect(leaves).toEqual(["a/x", "a/y"]);
	});

	it("only calls enter/exit when onLeftNode is not provided", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([a], undefined, enter, exit);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array and leaves it empty afterwards", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const stacks = new Set();
		const stack = [];
		traverse(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("keeps pre-existing stack entries", () => {
		const pre = { id: "pre" };
		const a = { id: "a" };
		const stack = [pre];
		const seen = [];
		traverse([a], s => seen.push([...s]), undefined, undefined, stack);
		expect(seen).toEqual([[pre, a]]);
		expect(stack).toEqual([pre]);
	});

	it("treats falsy pattern as leaf", () => {
		const a = { id: "a", pattern: undefined };
		const onLeft = jest.fn();
		traverse([a], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("accepts any iterable such as a Set", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const onLeft = jest.fn();
		traverse(new Set([a, b]), onLeft);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});
});
