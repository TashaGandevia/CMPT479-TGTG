const traverse = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("returns undefined", () => {
		expect(traverse([])).toBeUndefined();
		expect(traverse([{ id: "a" }])).toBeUndefined();
	});

	it("does nothing for an empty properties list", () => {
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

	it("recurses into patterns and does not call onLeftNode for non-leaf nodes", () => {
		const leaf1 = { id: "x" };
		const leaf2 = { id: "y" };
		const inner = { id: "inner", pattern: [leaf1] };
		const outer = { id: "outer", pattern: [inner, leaf2] };
		const seen = [];
		traverse([outer], stack => seen.push(stack.map(p => p.id)));
		expect(seen).toEqual([
			["outer", "inner", "x"],
			["outer", "y"]
		]);
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const leaf = { id: "leaf" };
		const mid = { id: "mid", pattern: [leaf] };
		const sibling = { id: "sib" };
		const events = [];
		traverse(
			[mid, sibling],
			stack => events.push(`leaf:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join(".")}`)
		);
		expect(events).toEqual([
			"enter:mid",
			"enter:mid.leaf",
			"leaf:mid.leaf",
			"exit:mid.leaf",
			"exit:mid",
			"enter:sib",
			"leaf:sib",
			"exit:sib"
		]);
	});

	it("calls enterNode and exitNode for non-leaf nodes even without onLeftNode", () => {
		const leaf = { id: "leaf" };
		const mid = { id: "mid", pattern: [leaf] };
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([mid], undefined, enter, exit);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array to all callbacks and empties it afterwards", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		const stacks = new Set();
		const stack = [];
		traverse(
			props,
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toBe(stack);
		expect(stack).toEqual([]);
	});

	it("uses a provided initial stack as prefix", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		const seen = [];
		traverse([a], s => seen.push([...s]), undefined, undefined, stack);
		expect(seen).toEqual([[root, a]]);
		expect(stack).toEqual([root]);
	});

	it("treats an empty pattern array as a non-leaf (truthy) and does not call onLeftNode", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([{ id: "a", pattern: [] }], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("stack depth reflects nesting at each callback", () => {
		const props = [
			{ id: "a", pattern: [{ id: "b", pattern: [{ id: "c" }] }] }
		];
		const depths = [];
		traverse(
			props,
			s => depths.push(["leaf", s.length]),
			s => depths.push(["enter", s.length]),
			s => depths.push(["exit", s.length])
		);
		expect(depths).toEqual([
			["enter", 1],
			["enter", 2],
			["enter", 3],
			["leaf", 3],
			["exit", 3],
			["exit", 2],
			["exit", 1]
		]);
	});
});
