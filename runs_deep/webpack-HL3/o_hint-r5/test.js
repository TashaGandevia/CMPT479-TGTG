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

	it("traverses nested patterns and maintains the stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const d = { id: "d" };
		const events = [];
		const ids = stack => stack.map(p => p.id).join(".");
		traverse(
			[a, d],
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
			"exit:a",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeft = jest.fn();
		traverse([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([outer, inner]);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const p = { id: "p", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([p], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("uses the provided stack and leaves it restored", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverse([a], stack2 => seen.push([...stack2]), undefined, undefined, stack);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack instance to all callbacks", () => {
		const stacks = new Set();
		const a = { id: "a", pattern: [{ id: "b" }] };
		const record = s => stacks.add(s);
		traverse([a], record, record, record);
		expect(stacks.size).toBe(1);
	});

	it("empties the default stack after traversal", () => {
		let captured;
		traverse([{ id: "a" }], s => {
			captured = s;
		});
		expect(captured).toEqual([]);
	});

	it("calls exit after enter even without onLeftNode", () => {
		const events = [];
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverse(
			[a],
			undefined,
			s => events.push("enter" + s.length),
			s => events.push("exit" + s.length)
		);
		expect(events).toEqual(["enter1", "enter2", "exit2", "exit1"]);
	});
});
