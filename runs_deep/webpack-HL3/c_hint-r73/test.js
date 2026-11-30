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

	it("does not throw when callbacks are omitted", () => {
		const props = [{ id: "a" }, { id: "b", pattern: new Set([{ id: "c" }]) }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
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

	it("traverses nested patterns and maintains the stack", () => {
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

	it("does not call onLeftNode for properties that have a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toBeDefined();
	});

	it("calls enter, leaf and exit in order for a single leaf", () => {
		const calls = [];
		const p = { id: "x" };
		traverseDestructuringAssignmentProperties(
			[p],
			() => calls.push("leaf"),
			() => calls.push("enter"),
			() => calls.push("exit")
		);
		expect(calls).toEqual(["enter", "leaf", "exit"]);
	});

	it("calls enter and exit but not leaf for a property with a pattern (empty)", () => {
		const calls = [];
		const p = { id: "x", pattern: [] };
		traverseDestructuringAssignmentProperties(
			[p],
			() => calls.push("leaf"),
			() => calls.push("enter"),
			() => calls.push("exit")
		);
		expect(calls).toEqual(["enter", "exit"]);
	});

	it("uses and empties a provided stack", () => {
		const stack = [];
		const p = { id: "x" };
		let lengthDuring;
		traverseDestructuringAssignmentProperties(
			[p],
			s => {
				lengthDuring = s.length;
				expect(s).toBe(stack);
			},
			undefined,
			undefined,
			stack
		);
		expect(lengthDuring).toBe(1);
		expect(stack).toHaveLength(0);
	});

	it("preserves existing entries in a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const p = { id: "x" };
		const snapshots = [];
		traverseDestructuringAssignmentProperties(
			[p],
			s => snapshots.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(snapshots).toEqual([[base, p]]);
		expect(stack).toEqual([base]);
	});

	it("works with iterable properties such as a Set", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const leaves = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), s =>
			leaves.push(s[s.length - 1].id)
		);
		expect(leaves).toEqual(["a", "b"]);
	});
});
