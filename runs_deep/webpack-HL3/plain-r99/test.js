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

	it("calls onLeftNode for leaf properties and passes the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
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

	it("does not call onLeftNode for properties that have a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
	});

	it("works when callbacks are omitted", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		expect(() =>
			traverseDestructuringAssignmentProperties([parent])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				[parent],
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const enter = [];
		traverseDestructuringAssignmentProperties([parent], undefined, stack =>
			enter.push(stack.length)
		);
		expect(enter).toEqual([1, 2]);
		const exit = [];
		traverseDestructuringAssignmentProperties(
			[parent],
			undefined,
			undefined,
			stack => exit.push(stack.length)
		);
		expect(exit).toEqual([2, 1]);
	});

	it("leaves the provided stack empty after traversal", () => {
		const stack = [];
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		traverseDestructuringAssignmentProperties(
			[parent],
			jest.fn(),
			jest.fn(),
			jest.fn(),
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses the provided initial stack as a prefix", () => {
		const root = { id: "root" };
		const leaf = { id: "leaf" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "leaf"]]);
		expect(stack).toEqual([root]);
	});

	it("supports iterables such as Set for patterns", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const parent = { id: "p", pattern: new Set([x, y]) };
		const seen = [];
		traverseDestructuringAssignmentProperties(new Set([parent]), s =>
			seen.push(s.map(p => p.id).join("."))
		);
		expect(seen).toEqual(["p.x", "p.y"]);
	});
});
