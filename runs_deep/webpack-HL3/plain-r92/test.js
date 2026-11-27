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

	it("calls onLeftNode for leaf properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		const onLeftNode = jest.fn(stack => {
			seen.push(stack.map(p => p.id));
		});
		traverseDestructuringAssignmentProperties([a, b], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(2);
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and maintains the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const e = { id: "e" };
		const a = { id: "a", pattern: [b, e] };

		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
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
			["enter", "a.e"],
			["leaf", "a.e"],
			["exit", "a.e"],
			["exit", "a"]
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toContain(leaf);
	});

	it("works without any callbacks", () => {
		const props = [{ pattern: [{}] }, {}];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const props = [{ id: 1, pattern: [{ id: 2 }] }];
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(props, undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array to callbacks and empties it afterwards", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		const stacks = new Set();
		const userStack = [];
		traverseDestructuringAssignmentProperties(
			props,
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			userStack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(userStack)).toBe(true);
		expect(userStack).toHaveLength(0);
	});

	it("respects an initial stack passed in", () => {
		const base = { id: "base" };
		const userStack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			stack => seen.push(stack.map(p => p.id)),
			undefined,
			undefined,
			userStack
		);
		expect(seen).toEqual([["base", "x"]]);
		expect(userStack).toEqual([base]);
	});

	it("supports iterable pattern such as Set", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: new Set([inner]) };
		const seen = [];
		traverseDestructuringAssignmentProperties(new Set([outer]), stack =>
			seen.push(stack.map(p => p.id))
		);
		expect(seen).toEqual([["outer", "inner"]]);
	});
});
