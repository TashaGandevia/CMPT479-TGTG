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

	it("does not throw when no callbacks are given", () => {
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

	it("recurses into nested patterns and does not call onLeftNode for non-leaf", () => {
		const events = [];
		const props = [
			{
				id: "a",
				pattern: [
					{ id: "b", pattern: [{ id: "c" }] },
					{ id: "d" }
				]
			},
			{ id: "e" }
		];
		const name = s => s.map(p => p.id).join(".");
		traverse(
			props,
			s => events.push("leaf:" + name(s)),
			s => events.push("enter:" + name(s)),
			s => events.push("exit:" + name(s))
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

	it("passes the same stack array to all callbacks and leaves it empty afterwards", () => {
		const stacks = new Set();
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		const cb = s => stacks.add(s);
		traverse(props, cb, cb, cb);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and restores it", () => {
		const initial = { id: "root" };
		const stack = [initial];
		const seen = [];
		traverse([{ id: "x" }], s => seen.push(s.map(p => p.id)), undefined, undefined, stack);
		expect(seen).toEqual([["root", "x"]]);
		expect(stack).toEqual([initial]);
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

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverse([{ id: "a", pattern: [] }], onLeft, enter);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
	});
});
