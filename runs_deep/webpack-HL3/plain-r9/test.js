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
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("calls enter, leaf and exit in order for flat properties", () => {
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

	it("recurses into nested patterns and does not call onLeftNode for non-leaf nodes", () => {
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

	it("works with Set patterns", () => {
		const c = { id: "c" };
		const a = { id: "a", pattern: new Set([c]) };
		const leaves = [];
		traverseDestructuringAssignmentProperties(new Set([a]), stack =>
			leaves.push(stack.map(p => p.id))
		);
		expect(leaves).toEqual([["a", "c"]]);
	});

	it("works when callbacks are omitted", () => {
		const c = { id: "c" };
		const a = { id: "a", pattern: [c] };
		expect(() =>
			traverseDestructuringAssignmentProperties([a, { id: "x" }])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([a], undefined, undefined, undefined)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("leaves the stack empty after traversal and uses a provided stack", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);

		const base = { id: "base" };
		const stack2 = [base];
		const leaves = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => leaves.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack2
		);
		expect(leaves).toEqual([["base", "a", "b"]]);
		expect(stack2).toEqual([base]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stacks = new Set();
		const collect = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([a], collect, collect, collect);
		expect(stacks.size).toBe(1);
	});

	it("treats a property with an empty pattern as non-leaf", () => {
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
