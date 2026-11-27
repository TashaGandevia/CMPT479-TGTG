const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties array", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("does not throw when no callbacks are provided", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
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

	it("calls enter, leaf, exit in order for flat properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			s => events.push(["left", s.map(p => p.id)]),
			s => events.push(["enter", s.map(p => p.id)]),
			s => events.push(["exit", s.map(p => p.id)])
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
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => events.push(["left", s.map(p => p.id)]),
			s => events.push(["enter", s.map(p => p.id)]),
			s => events.push(["exit", s.map(p => p.id)])
		);
		expect(events).toEqual([
			["enter", ["a"]],
			["enter", ["a", "b"]],
			["enter", ["a", "b", "c"]],
			["left", ["a", "b", "c"]],
			["exit", ["a", "b", "c"]],
			["exit", ["a", "b"]],
			["exit", ["a"]]
		]);
	});

	it("handles siblings within nested patterns", () => {
		const events = [];
		const props = [
			{ id: "a", pattern: [{ id: "x" }, { id: "y" }] },
			{ id: "b" }
		];
		traverseDestructuringAssignmentProperties(props, s =>
			events.push(s.map(p => p.id).join("."))
		);
		expect(events).toEqual(["a.x", "a.y", "b"]);
	});

	it("passes the same stack array to all callbacks and leaves it empty afterwards", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		const stack = [];
		traverseDestructuringAssignmentProperties(
			props,
			record,
			record,
			record,
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("uses the provided initial stack as a prefix", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[root, a]]);
		expect(stack).toEqual([root]);
	});

	it("works with only enterNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode, exiting children before parents", () => {
		const order = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }],
			undefined,
			undefined,
			s => order.push(s.map(p => p.id).join("."))
		);
		expect(order).toEqual(["a.b", "a"]);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeft,
			enter
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
	});
});
