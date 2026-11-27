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

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and tracks the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		const entered = [];
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[a, e],
			stack => leaves.push(stack.map(p => p.id).join(".")),
			stack => entered.push(stack.map(p => p.id).join(".")),
			stack => exited.push(stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a.b.c", "a.b.d", "e"]);
		expect(entered).toEqual(["a", "a.b", "a.b.c", "a.b.d", "e"]);
		expect(exited).toEqual(["a.b.c", "a.b.d", "a.b", "a", "e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toEqual([]);
	});

	it("calls enter, leaf and exit in the right order for a leaf", () => {
		const calls = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			() => calls.push("leaf"),
			() => calls.push("enter"),
			() => calls.push("exit")
		);
		expect(calls).toEqual(["enter", "leaf", "exit"]);
	});

	it("calls enter and exit but not leaf for a pattern property", () => {
		const calls = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x", pattern: [] }],
			() => calls.push("leaf"),
			() => calls.push("enter"),
			() => calls.push("exit")
		);
		expect(calls).toEqual(["enter", "exit"]);
	});

	it("uses the same stack array and empties it afterwards", () => {
		const stacks = new Set();
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		const stack = [];
		traverseDestructuringAssignmentProperties(
			props,
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves pre-existing items in a provided stack", () => {
		const base = { id: "base" };
		const a = { id: "a" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("supports iterable patterns such as Sets", () => {
		const c = { id: "c" };
		const a = { id: "a", pattern: new Set([c]) };
		const seen = [];
		traverseDestructuringAssignmentProperties(new Set([a]), s =>
			seen.push(s.map(p => p.id).join("."))
		);
		expect(seen).toEqual(["a.c"]);
	});

	it("works with only exitNode provided", () => {
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a" }, { id: "b" }],
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});
});
