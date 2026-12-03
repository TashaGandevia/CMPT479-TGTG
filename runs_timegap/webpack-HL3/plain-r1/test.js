const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties set", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set(),
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).not.toHaveBeenCalled();
		expect(exitNode).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for leaf properties and enter/exit for each", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => events.push(["leaf", stack.map(p => p.id)]),
			stack => events.push(["enter", stack.map(p => p.id)]),
			stack => events.push(["exit", stack.map(p => p.id)])
		);
		expect(events).toEqual([
			["enter", ["a"]],
			["leaf", ["a"]],
			["exit", ["a"]],
			["enter", ["b"]],
			["leaf", ["b"]],
			["exit", ["b"]]
		]);
	});

	it("traverses nested patterns recursively with a growing stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const events = [];
		traverseDestructuringAssignmentProperties(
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

	it("does not call onLeftNode for properties that have a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toContain(leaf);
	});

	it("works when callbacks are omitted", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() =>
			traverseDestructuringAssignmentProperties([a])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([a], undefined, undefined)
		).not.toThrow();
	});

	it("works with only some callbacks provided", () => {
		const a = { id: "a" };
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			enterNode,
			undefined
		);
		expect(enterNode).toHaveBeenCalledTimes(1);

		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exitNode);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("uses the provided stack and leaves it empty afterwards", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stack = [];
		let seen;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				seen = s;
			},
			undefined,
			undefined,
			stack
		);
		expect(seen).toBe(stack);
		expect(stack).toHaveLength(0);
	});

	it("preserves existing items in a provided stack", () => {
		const base = { id: "base" };
		const a = { id: "a" };
		const stack = [base];
		const snapshots = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => snapshots.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(snapshots).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("supports iterables such as Set", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([a, b]), onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(2);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});
});
