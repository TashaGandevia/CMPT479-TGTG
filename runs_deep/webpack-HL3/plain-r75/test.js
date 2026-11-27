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

	it("traverses nested patterns and tracks the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const events = [];
		const ids = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => events.push(`leaf ${ids(stack)}`),
			stack => events.push(`enter ${ids(stack)}`),
			stack => events.push(`exit ${ids(stack)}`)
		);
		expect(events).toEqual([
			"enter a",
			"leaf a",
			"exit a",
			"enter b",
			"enter b.c",
			"leaf b.c",
			"exit b.c",
			"enter b.d",
			"leaf b.d",
			"exit b.d",
			"exit b"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([outer, inner]);
	});

	it("works without any callbacks", () => {
		const p = { id: "p", pattern: [{ id: "q" }] };
		expect(() =>
			traverseDestructuringAssignmentProperties([p])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([p], undefined, undefined)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const p = { id: "p", pattern: [{ id: "q" }] };
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([p], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		traverseDestructuringAssignmentProperties([p], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("empties the stack after traversal and uses a provided stack", () => {
		const p = { id: "p", pattern: [{ id: "q" }] };
		const stack = [];
		traverseDestructuringAssignmentProperties([p], undefined, undefined, undefined, stack);
		expect(stack).toEqual([]);

		const base = { id: "base" };
		const lens = [];
		traverseDestructuringAssignmentProperties(
			[p],
			s => lens.push(s.slice()),
			undefined,
			undefined,
			[base]
		);
		expect(lens).toEqual([[base, p, p.pattern[0]]]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const p = { id: "p" };
		const stacks = [];
		traverseDestructuringAssignmentProperties(
			[p],
			s => stacks.push(s),
			s => stacks.push(s),
			s => stacks.push(s)
		);
		expect(stacks).toHaveLength(3);
		expect(stacks[0]).toBe(stacks[1]);
		expect(stacks[1]).toBe(stacks[2]);
	});

	it("handles deeply nested patterns", () => {
		const leaf = { id: "leaf" };
		const l2 = { id: "l2", pattern: [leaf] };
		const l1 = { id: "l1", pattern: [l2] };
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[l1],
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
