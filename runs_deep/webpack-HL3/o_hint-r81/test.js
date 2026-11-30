const traverse = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("returns undefined", () => {
		expect(traverse([])).toBeUndefined();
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

	it("calls onLeftNode for leaf properties with stack containing the property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push(stack.slice()));
		expect(seen).toEqual([[a], [b]]);
	});

	it("calls enter, leaf and exit in order", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const calls = [];
		traverse(
			[a, b],
			s => calls.push(["leaf", s.map(p => p.id)]),
			s => calls.push(["enter", s.map(p => p.id)]),
			s => calls.push(["exit", s.map(p => p.id)])
		);
		expect(calls).toEqual([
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
		const calls = [];
		traverse(
			[a, d],
			s => calls.push(["leaf", s.map(p => p.id).join(".")]),
			s => calls.push(["enter", s.map(p => p.id).join(".")]),
			s => calls.push(["exit", s.map(p => p.id).join(".")])
		);
		expect(calls).toEqual([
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

	it("handles multiple nested children", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const a = { id: "a", pattern: [x, y] };
		const leaves = [];
		traverse([a], s => leaves.push(s.map(p => p.id).join(".")));
		expect(leaves).toEqual(["a.x", "a.y"]);
	});

	it("works with optional callbacks omitted", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() => traverse([a])).not.toThrow();
		expect(() => traverse([a], undefined, undefined, undefined)).not.toThrow();
		const enter = jest.fn();
		traverse([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		traverse([a], null, null, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and restores a provided stack", () => {
		const pre = { id: "pre" };
		const stack = [pre];
		const a = { id: "a" };
		const seen = [];
		traverse([a], s => seen.push(s.slice()), undefined, undefined, stack);
		expect(seen).toEqual([[pre, a]]);
		expect(stack).toEqual([pre]);
	});

	it("passes the same stack array to all callbacks and empties it afterwards", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stacks = new Set();
		const rec = s => stacks.add(s);
		traverse([a], rec, rec, rec);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("treats property with empty pattern array as non-leaf (truthy)", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("accepts any iterable of properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const onLeft = jest.fn();
		traverse(new Set([a, b]), onLeft);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});
});
