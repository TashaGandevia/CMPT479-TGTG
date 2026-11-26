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

	it("works with no callbacks provided", () => {
		expect(() =>
			traverse([{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }])
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and calls callbacks in order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const events = [];
		const ids = stack => stack.map(p => p.id).join(".");
		traverse(
			[a],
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
			"enter a.d",
			"leaf a.d",
			"exit a.d",
			"exit a"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		traverse([{ id: "a", pattern: [{ id: "b" }] }], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(p => p.id)).toEqual(["a", "b"]);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([{ id: "a", pattern: [] }], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("passes the same stack array and leaves it empty afterwards", () => {
		const stacks = new Set();
		const stack = [];
		traverse(
			[{ id: "a", pattern: [{ id: "b" }] }],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves existing items in a provided stack", () => {
		const root = { id: "root" };
		const stack = [root];
		const seen = [];
		traverse([{ id: "a" }], s => seen.push(s.map(p => p.id)), undefined, undefined, stack);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([root]);
	});

	it("works with only enterNode or only exitNode", () => {
		const enter = jest.fn();
		traverse([{ id: "a" }, { id: "b" }], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverse([{ id: "a" }, { id: "b" }], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("exit sees the same stack top as enter", () => {
		const a = { id: "a" };
		let enterTop;
		let exitTop;
		traverse(
			[a],
			undefined,
			s => (enterTop = s[s.length - 1]),
			s => (exitTop = s[s.length - 1])
		);
		expect(enterTop).toBe(a);
		expect(exitTop).toBe(a);
	});
});
