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

	it("calls enter and exit for each property in order, and onLeftNode in between", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => events.push(["left", stack.map(p => p.id)]),
			stack => events.push(["enter", stack.map(p => p.id)]),
			stack => events.push(["exit", stack.map(p => p.id)])
		);
		expect(events).toEqual([
			["enter", ["a"]],
			["left", ["a"]],
			["exit", ["a"]],
			["enter", ["b"]],
			["left", ["b"]],
			["exit", ["b"]]
		]);
	});

	it("recurses into nested patterns and does not call onLeftNode for non-leaf nodes", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, e],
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
			["enter", "a.b.d"],
			["left", "a.b.d"],
			["exit", "a.b.d"],
			["exit", "a.b"],
			["exit", "a"],
			["enter", "e"],
			["left", "e"],
			["exit", "e"]
		]);
	});

	it("works when callbacks are omitted", () => {
		const a = { pattern: [{}] };
		expect(() => traverseDestructuringAssignmentProperties([a])).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([a], undefined, undefined, undefined)
		).not.toThrow();
	});

	it("works with only some callbacks provided", () => {
		const leaf = { id: 1 };
		const a = { pattern: [leaf] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);

		const left = jest.fn();
		traverseDestructuringAssignmentProperties([a], left);
		expect(left).toHaveBeenCalledTimes(1);
	});

	it("leaves the stack empty after traversal and uses a shared stack", () => {
		const a = { pattern: [{ id: "x" }] };
		const stack = [];
		const stacks = new Set();
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stack).toEqual([]);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
	});

	it("preserves existing entries in a provided stack", () => {
		const base = { id: "base" };
		const a = { id: "a" };
		const stack = [base];
		let captured;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				captured = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(captured).toEqual([base, a]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with a falsy pattern as a leaf", () => {
		const a = { id: "a", pattern: undefined };
		const left = jest.fn();
		traverseDestructuringAssignmentProperties([a], left);
		expect(left).toHaveBeenCalledTimes(1);
	});

	it("supports iterables such as Sets", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const left = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([a, b]), left);
		expect(left).toHaveBeenCalledTimes(2);
	});
});
