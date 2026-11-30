const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties set", () => {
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
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and keeps the stack of ancestors", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a", "b.c", "b.d"]);
	});

	it("calls enter, leaf and exit in the right order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a" };
		const events = [];
		const path = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[b, a],
			stack => events.push(`leaf:${path(stack)}`),
			stack => events.push(`enter:${path(stack)}`),
			stack => events.push(`exit:${path(stack)}`)
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b",
			"enter:a",
			"leaf:a",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const b = { id: "b", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([b], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works without optional callbacks", () => {
		const b = { pattern: [{}] };
		expect(() =>
			traverseDestructuringAssignmentProperties([b, {}])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([b, {}], undefined, undefined)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a" };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(1);
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("leaves the provided stack empty afterwards", () => {
		const stack = [];
		const b = { pattern: [{}, {}] };
		traverseDestructuringAssignmentProperties([b, {}], jest.fn(), undefined, undefined, stack);
		expect(stack).toEqual([]);
	});

	it("uses a pre-populated stack as a prefix", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([root]);
	});

	it("shares the same stack array across calls", () => {
		const a = { pattern: [{}] };
		const stacks = new Set();
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
	});

	it("handles deeply nested patterns", () => {
		const leaf = { id: "leaf" };
		const l2 = { id: "l2", pattern: [leaf] };
		const l1 = { id: "l1", pattern: [l2] };
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[l1],
			s => depths.push(s.length),
			s => depths.push(-s.length)
		);
		expect(depths).toEqual([-1, -2, -3, 3]);
	});
});
