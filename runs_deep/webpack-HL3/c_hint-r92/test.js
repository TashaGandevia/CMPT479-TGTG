const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties array", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).not.toHaveBeenCalled();
		expect(exitNode).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for leaf properties without a pattern", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and maintains the stack", () => {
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

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
	});

	it("works when callbacks are omitted", () => {
		const props = [{ pattern: [{}] }, {}];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				props,
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const props = [{ id: 1 }, { id: 2 }];
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			enterNode,
			undefined
		);
		expect(enterNode).toHaveBeenCalledTimes(2);

		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});

	it("empties the stack after traversal and uses the provided stack", () => {
		const stack = [];
		const props = [{ pattern: [{}] }];
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
		const root = { id: "root" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "x"]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[{ pattern: [{}] }],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
	});

	it("treats an empty pattern array as a pattern (truthy) and skips onLeftNode", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ pattern: [] }],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});
});
