const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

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

	it("does not throw when no callbacks are provided", () => {
		const props = [{ id: "a" }, { id: "b", pattern: new Set([{ id: "c" }]) }];
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
	});

	it("calls onLeftNode for each leaf property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
		expect(seen[0][0]).toBe(a);
		expect(seen[1][0]).toBe(b);
	});

	it("traverses nested patterns with the full stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const e = { id: "e" };
		const a = { id: "a", pattern: [b, e] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([
			["a", "b", "c"],
			["a", "b", "d"],
			["a", "e"]
		]);
	});

	it("calls enter, leaf and exit in the correct order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
	});

	it("works with enterNode/exitNode without onLeftNode", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[outer],
			undefined,
			enterNode,
			exitNode
		);
		expect(enterNode).toHaveBeenCalledTimes(2);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});

	it("leaves the stack empty after traversal and uses the same stack instance", () => {
		const stacks = new Set();
		const custom = [];
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		traverseDestructuringAssignmentProperties(
			[a],
			stack => stacks.add(stack),
			stack => stacks.add(stack),
			stack => stacks.add(stack),
			custom
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(custom)).toBe(true);
		expect(custom).toEqual([]);
	});

	it("preserves existing items in a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with a falsy pattern as a leaf", () => {
		const a = { id: "a", pattern: undefined };
		const b = { id: "b", pattern: null };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([a, b], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(2);
	});

	it("supports iterable patterns such as Sets", () => {
		const c = { id: "c" };
		const a = { id: "a", pattern: new Set([c]) };
		const leaves = [];
		traverseDestructuringAssignmentProperties(new Set([a]), stack =>
			leaves.push(stack.map(p => p.id))
		);
		expect(leaves).toEqual([["a", "c"]]);
	});
});
