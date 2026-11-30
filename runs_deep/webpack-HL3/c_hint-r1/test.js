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

	it("calls onLeftNode for leaf properties with the stack", () => {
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
		const e = { id: "e" };
		const a = { id: "a", pattern: [b, e] };
		const leaves = [];
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => leaves.push(stack.map(p => p.id).join(".")),
			stack => events.push("enter " + stack.map(p => p.id).join(".")),
			stack => events.push("exit " + stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a.b.c", "a.b.d", "a.e"]);
		expect(events).toEqual([
			"enter a",
			"enter a.b",
			"enter a.b.c",
			"exit a.b.c",
			"enter a.b.d",
			"exit a.b.d",
			"exit a.b",
			"enter a.e",
			"exit a.e",
			"exit a"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toBeDefined();
	});

	it("works when callbacks are omitted", () => {
		const a = { pattern: [{}] };
		expect(() =>
			traverseDestructuringAssignmentProperties([a, {}])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				[a],
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = [];
		traverseDestructuringAssignmentProperties([a], null, stack =>
			enter.push(stack.length)
		);
		expect(enter).toEqual([1, 2]);

		const exit = [];
		traverseDestructuringAssignmentProperties([a], null, null, stack =>
			exit.push(stack.length)
		);
		expect(exit).toEqual([2, 1]);
	});

	it("uses and empties a provided stack", () => {
		const a = { id: "a" };
		const stack = [];
		let sameRef = false;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				sameRef = s === stack;
			},
			undefined,
			undefined,
			stack
		);
		expect(sameRef).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
		const pre = { id: "pre" };
		const a = { id: "a" };
		const stack = [pre];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[pre, a]]);
		expect(stack).toEqual([pre]);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const a = { pattern: [] };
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

	it("calls enter, leaf, exit in order for a leaf", () => {
		const order = [];
		traverseDestructuringAssignmentProperties(
			[{}],
			() => order.push("leaf"),
			() => order.push("enter"),
			() => order.push("exit")
		);
		expect(order).toEqual(["enter", "leaf", "exit"]);
	});
});
