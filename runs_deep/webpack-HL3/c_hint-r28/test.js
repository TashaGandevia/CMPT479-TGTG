const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				{ pattern: new Set([{ id: 1 }]) },
				{ id: 2 }
			])
		).not.toThrow();
	});

	it("traverses nested patterns and maintains the stack", () => {
		const leaf1 = { id: "leaf1" };
		const leaf2 = { id: "leaf2" };
		const inner = { id: "inner", pattern: [leaf1] };
		const outer = { id: "outer", pattern: [inner, leaf2] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[outer],
			stack => events.push(["left", stack.map(p => p.id)]),
			stack => events.push(["enter", stack.map(p => p.id)]),
			stack => events.push(["exit", stack.map(p => p.id)])
		);
		expect(events).toEqual([
			["enter", ["outer"]],
			["enter", ["outer", "inner"]],
			["enter", ["outer", "inner", "leaf1"]],
			["left", ["outer", "inner", "leaf1"]],
			["exit", ["outer", "inner", "leaf1"]],
			["exit", ["outer", "inner"]],
			["enter", ["outer", "leaf2"]],
			["left", ["outer", "leaf2"]],
			["exit", ["outer", "leaf2"]],
			["exit", ["outer"]]
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain(leaf);
	});

	it("supports iterables such as Set as properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const ids = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), stack =>
			ids.push(stack[stack.length - 1].id)
		);
		expect(ids).toEqual(["a", "b"]);
	});

	it("passes the same stack array to all callbacks and empties it afterwards", () => {
		const stacks = new Set();
		const p = { pattern: [{ id: 1 }] };
		const initial = [];
		traverseDestructuringAssignmentProperties(
			[p],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			initial
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(initial)).toBe(true);
		expect(initial).toEqual([]);
	});

	it("respects a provided initial stack", () => {
		const root = { id: "root" };
		const leaf = { id: "leaf" };
		const seen = [];
		const stack = [root];
		traverseDestructuringAssignmentProperties(
			[leaf],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[root, leaf]]);
		expect(stack).toEqual([root]);
	});

	it("calls enter and exit even when onLeftNode is missing", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: 1 }, { id: 2, pattern: [{ id: 3 }] }],
			undefined,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(3);
		expect(exit).toHaveBeenCalledTimes(3);
	});

	it("treats an empty-array pattern as a pattern (truthy)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "x", pattern: [] }],
			onLeft,
			enter
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
	});
});
