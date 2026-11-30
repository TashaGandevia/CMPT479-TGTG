const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(new Set(), onLeft, enter, exit);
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

	it("calls enter and exit for each node in order, with nested patterns", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, d],
			stack => events.push(["left", stack.map(p => p.id).join(".")]),
			stack => events.push(["enter", stack.map(p => p.id).join(".")]),
			stack => events.push(["exit", stack.map(p => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "a"],
			["enter", "a.b"],
			["enter", "a.b.c"],
			["left", "a.b.c"],
			["exit", "a.b.c"],
			["exit", "a.b"],
			["exit", "a"],
			["enter", "d"],
			["left", "d"],
			["exit", "d"]
		]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain(leaf);
	});

	it("works when callbacks are omitted", () => {
		const a = { pattern: [{}] };
		expect(() =>
			traverseDestructuringAssignmentProperties([a])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([a], undefined, undefined, undefined)
		).not.toThrow();
	});

	it("uses and restores a provided stack", () => {
		const pre = { id: "pre" };
		const a = { id: "a" };
		const stack = [pre];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[pre, a]]);
		expect(stack).toEqual([pre]);
	});

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		const a = { pattern: [{ pattern: [{}] }] };
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toHaveLength(0);
	});

	it("passes the same stack instance to all callbacks", () => {
		const a = { pattern: [{}] };
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(stacks.size).toBe(1);
	});

	it("supports Set as properties for nested patterns", () => {
		const leaf = { id: "leaf" };
		const root = { id: "root", pattern: new Set([leaf]) };
		const depths = [];
		traverseDestructuringAssignmentProperties(new Set([root]), stack =>
			depths.push(stack.length)
		);
		expect(depths).toEqual([2]);
	});
});
