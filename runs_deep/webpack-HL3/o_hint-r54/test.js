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

	it("calls onLeftNode for leaf properties with stack containing the property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("calls enter, leaf, exit in order for a flat list", () => {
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

	it("recurses into patterns and does not call onLeftNode for non-leaf nodes", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const events = [];
		traverse(
			[a],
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
			["enter", "a.b.d"],
			["leaf", "a.b.d"],
			["exit", "a.b.d"],
			["exit", "a.b"],
			["exit", "a"]
		]);
	});

	it("supports iterables such as Set as patterns", () => {
		const c = { id: "c" };
		const a = { id: "a", pattern: new Set([c]) };
		const leaves = [];
		traverse([a], s => leaves.push(s.map(p => p.id)));
		expect(leaves).toEqual([["a", "c"]]);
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
		const order = [];
		traverse([a], undefined, undefined, s => order.push(s.length));
		expect(order).toEqual([2, 1]);
	});

	it("uses and restores a provided stack", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		const seen = [];
		traverse([a], s => seen.push(s.map(p => p.id)), undefined, undefined, stack);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([root]);
	});

	it("leaves the stack empty after traversal and shares the same stack object", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const stacks = new Set();
		let captured;
		traverse([a], s => {
			stacks.add(s);
			captured = s;
		}, s => stacks.add(s));
		expect(stacks.size).toBe(1);
		expect(captured).toEqual([]);
	});

	it("treats property with empty pattern array as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const leaf = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([a], leaf, enter, exit);
		expect(leaf).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
