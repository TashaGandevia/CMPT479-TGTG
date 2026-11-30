const traverse = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("returns undefined", () => {
		expect(traverse([], jest.fn())).toBeUndefined();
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

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("works without any callbacks", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() => traverse([a])).not.toThrow();
		expect(() => traverse([a], undefined, undefined, undefined)).not.toThrow();
	});

	it("traverses nested patterns with enter/leaf/exit in order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const e = { id: "e" };
		const events = [];
		const ids = stack => stack.map(p => p.id).join(".");
		traverse(
			[a, e],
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
			"exit:a",
			"enter:e",
			"leaf:e",
			"exit:e"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeft = jest.fn();
		traverse([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain(inner);
	});

	it("does not call onLeftNode for a property with an empty pattern array", () => {
		const outer = { id: "outer", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([outer], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("uses a shared stack that is empty after traversal", () => {
		const stack = [];
		const refs = new Set();
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverse(
			[a],
			s => refs.add(s),
			s => refs.add(s),
			s => refs.add(s),
			stack
		);
		expect(refs.size).toBe(1);
		expect(refs.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves existing stack contents as a prefix", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverse([a], s => seen.push([...s]), undefined, undefined, stack);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("pops the stack between siblings", () => {
		const lengths = [];
		traverse(
			[{ id: "a" }, { id: "b" }, { id: "c" }],
			undefined,
			s => lengths.push(s.length)
		);
		expect(lengths).toEqual([1, 1, 1]);
	});

	it("only enter and exit are called when onLeftNode is missing", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([{ id: "a" }, { id: "b" }], undefined, enter, exit);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(2);
	});
});
