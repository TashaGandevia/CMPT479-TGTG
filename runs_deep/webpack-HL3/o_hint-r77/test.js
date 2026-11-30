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
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() => traverse(props)).not.toThrow();
	});

	it("calls onLeftNode for each leaf with the current stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns, tracking the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const events = [];
		traverse(
			[b, a],
			stack => events.push(["leaf", stack.map(p => p.id).join(".")]),
			stack => events.push(["enter", stack.map(p => p.id).join(".")]),
			stack => events.push(["exit", stack.map(p => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "b"],
			["enter", "b.c"],
			["leaf", "b.c"],
			["exit", "b.c"],
			["enter", "b.d"],
			["leaf", "b.d"],
			["exit", "b.d"],
			["exit", "b"],
			["enter", "a"],
			["leaf", "a"],
			["exit", "a"]
		]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeft = jest.fn();
		traverse([{ id: "x", pattern: [{ id: "y" }] }], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(p => p.id)).toEqual(["x", "y"]);
	});

	it("treats a node with an empty pattern array as non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		// empty array is truthy, so it recurses and nothing is a leaf
		traverse([{ id: "x", pattern: [] }], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("uses the same stack array for all callbacks and empties it at the end", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverse([{ id: "a", pattern: [{ id: "b" }] }], record, record, record);
		expect(stacks.size).toBe(1);
		const [stack] = [...stacks];
		expect(stack).toEqual([]);
	});

	it("uses a provided stack and preserves existing entries", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverse([a], s => seen.push([...s]), null, null, stack);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("pops the stack after each sibling", () => {
		const lengths = [];
		traverse(
			[{ id: "a" }, { id: "b" }],
			null,
			s => lengths.push(s.length),
			null
		);
		expect(lengths).toEqual([1, 1]);
	});

	it("calls enter and exit in matched order with only enter given", () => {
		const enter = jest.fn();
		traverse([{ id: "a", pattern: [{ id: "b" }] }], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});
});
