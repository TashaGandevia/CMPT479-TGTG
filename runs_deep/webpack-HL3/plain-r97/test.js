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

	it("calls onLeftNode for leaf properties, in order", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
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
	});

	it("works without optional callbacks", () => {
		const p = { pattern: [{}] };
		expect(() =>
			traverseDestructuringAssignmentProperties([p])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([p], undefined, undefined, undefined)
		).not.toThrow();
	});

	it("uses and empties a provided stack", () => {
		const stack = [];
		const p = { id: "p" };
		let inside;
		traverseDestructuringAssignmentProperties(
			[p],
			s => {
				inside = s;
			},
			undefined,
			undefined,
			stack
		);
		expect(inside).toBe(stack);
		expect(stack).toHaveLength(0);
	});

	it("preserves existing stack contents", () => {
		const base = { id: "base" };
		const stack = [base];
		const p = { id: "p" };
		let snapshot;
		traverseDestructuringAssignmentProperties(
			[p],
			s => {
				snapshot = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(snapshot).toEqual([base, p]);
		expect(stack).toEqual([base]);
	});

	it("pops the stack after exitNode is called", () => {
		const p = { id: "p" };
		const stack = [];
		let lengthAtExit;
		traverseDestructuringAssignmentProperties(
			[p],
			undefined,
			undefined,
			s => {
				lengthAtExit = s.length;
			},
			stack
		);
		expect(lengthAtExit).toBe(1);
		expect(stack).toHaveLength(0);
	});

	it("supports Set as properties and nested Set patterns", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: new Set([inner]) };
		const ids = [];
		traverseDestructuringAssignmentProperties(new Set([outer]), stack => {
			ids.push(stack.map(p => p.id));
		});
		expect(ids).toEqual([["outer", "inner"]]);
	});
});
