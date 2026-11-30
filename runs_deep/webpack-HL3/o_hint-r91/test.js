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

	it("calls onLeftNode for leaf properties in order", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push(stack.map(p => p.id)));
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("recurses into patterns and builds the stack path", () => {
		const props = [
			{
				id: "a",
				pattern: [
					{ id: "b" },
					{ id: "c", pattern: [{ id: "d" }] }
				]
			},
			{ id: "e" }
		];
		const leaves = [];
		traverse(props, stack => leaves.push(stack.map(p => p.id).join(".")));
		expect(leaves).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const parent = { id: "a", pattern: [{ id: "b" }] };
		const onLeft = jest.fn();
		traverse([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toHaveLength(2);
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const props = [
			{ id: "a", pattern: [{ id: "b" }] },
			{ id: "c" }
		];
		const events = [];
		const snap = stack => stack.map(p => p.id).join(".");
		traverse(
			props,
			stack => events.push("leaf:" + snap(stack)),
			stack => events.push("enter:" + snap(stack)),
			stack => events.push("exit:" + snap(stack))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"leaf:a.b",
			"exit:a.b",
			"exit:a",
			"enter:c",
			"leaf:c",
			"exit:c"
		]);
	});

	it("works with only enterNode", () => {
		const enter = jest.fn();
		traverse([{ id: "a", pattern: [{ id: "b" }] }], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const exit = jest.fn();
		traverse([{ id: "a", pattern: [{ id: "b" }] }], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array to every callback and leaves it empty afterwards", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverse(
			[{ id: "a", pattern: [{ id: "b" }] }],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and restores it", () => {
		const base = { id: "base" };
		const stack = [base];
		const paths = [];
		traverse([{ id: "a" }], s => paths.push(s.map(p => p.id)), undefined, undefined, stack);
		expect(paths).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("puts the current property at the top of the stack on enter", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const tops = [];
		traverse([a], undefined, stack => tops.push(stack[stack.length - 1].id));
		expect(tops).toEqual(["a", "b"]);
	});

	it("treats an empty pattern array as a pattern (truthy) and not a leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverse([{ id: "a", pattern: [] }], onLeft, enter);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});
});
