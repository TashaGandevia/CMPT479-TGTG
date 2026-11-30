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

	it("calls onLeftNode for leaf properties with stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push(stack.slice()));
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and tracks the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const events = [];
		traverse(
			[a, e],
			stack => events.push(["leaf", stack.map(p => p.id).join(".")]),
			stack => events.push(["enter", stack.map(p => p.id).join(".")]),
			stack => events.push(["exit", stack.map(p => p.id).join(".")])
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
			["exit", "a"],
			["enter", "e"],
			["leaf", "e"],
			["exit", "e"]
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "p", pattern: [leaf] };
		const onLeft = jest.fn();
		traverse([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0][1]).toBe(leaf);
	});

	it("works with optional callbacks omitted", () => {
		const p = { pattern: [{}] };
		expect(() => traverse([p])).not.toThrow();
		expect(() => traverse([p], undefined, jest.fn())).not.toThrow();
		expect(() =>
			traverse([p], undefined, undefined, jest.fn())
		).not.toThrow();
	});

	it("uses the provided stack and leaves it restored", () => {
		const base = { id: "base" };
		const stack = [base];
		const p = { id: "p" };
		let observed;
		traverse([p], s => (observed = s.slice()), undefined, undefined, stack);
		expect(observed).toEqual([base, p]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array to all callbacks", () => {
		const p = { pattern: [{}] };
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverse([p], record, record, record);
		expect(stacks.size).toBe(1);
	});

	it("empty stack after traversal with default stack, and pattern empty array", () => {
		const enter = jest.fn();
		const onLeft = jest.fn();
		const exit = jest.fn();
		// An empty array pattern is truthy: no leaf call, but enter/exit still happen
		traverse([{ pattern: [] }], onLeft, enter, exit);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});
});
