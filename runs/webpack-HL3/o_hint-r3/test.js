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

	it("calls onLeftNode for leaf properties with stack containing them", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and only calls onLeftNode for leaves", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const seen = [];
		traverse([a, e], stack => seen.push(stack.map(p => p.id).join(".")));
		expect(seen).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("calls enter and exit in correct order for every node", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const events = [];
		const path = s => s.map(p => p.id).join(".");
		traverse(
			[b, d],
			s => events.push("leaf:" + path(s)),
			s => events.push("enter:" + path(s)),
			s => events.push("exit:" + path(s))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("does not call onLeftNode for nodes with pattern", () => {
		const onLeft = jest.fn();
		traverse([{ id: "a", pattern: [] }], onLeft);
		expect(onLeft).not.toHaveBeenCalled();
	});

	it("works without optional callbacks", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		expect(() => traverse(props)).not.toThrow();
		expect(() => traverse(props, undefined, undefined, undefined)).not.toThrow();
		const enter = jest.fn();
		traverse(props, undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		traverse(props, undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses the same stack array and leaves it empty afterwards", () => {
		const stack = [];
		const arrays = new Set();
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		traverse(
			props,
			s => arrays.add(s),
			s => arrays.add(s),
			s => arrays.add(s),
			stack
		);
		expect(arrays.size).toBe(1);
		expect(arrays.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("respects a pre-populated stack", () => {
		const root = { id: "root" };
		const stack = [root];
		const seen = [];
		traverse(
			[{ id: "x" }],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "x"]]);
		expect(stack).toEqual([root]);
	});

	it("stack depth reflects nesting in enter and exit", () => {
		const depths = [];
		const props = [{ id: "a", pattern: [{ id: "b", pattern: [{ id: "c" }] }] }];
		traverse(
			props,
			undefined,
			s => depths.push(["enter", s.length]),
			s => depths.push(["exit", s.length])
		);
		expect(depths).toEqual([
			["enter", 1],
			["enter", 2],
			["enter", 3],
			["exit", 3],
			["exit", 2],
			["exit", 1]
		]);
	});
});
