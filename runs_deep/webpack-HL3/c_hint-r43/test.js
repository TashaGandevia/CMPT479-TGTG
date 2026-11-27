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
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property", () => {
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
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const d = { id: "d" };
		const leafs = [];
		const entered = [];
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[a, d],
			stack => leafs.push(stack.map(p => p.id).join(".")),
			stack => entered.push(stack.map(p => p.id).join(".")),
			stack => exited.push(stack.map(p => p.id).join("."))
		);
		expect(leafs).toEqual(["a.b.c", "d"]);
		expect(entered).toEqual(["a", "a.b", "a.b.c", "d"]);
		expect(exited).toEqual(["a.b.c", "a.b", "a", "d"]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toContain;
	});

	it("calls enter, leaf and exit in the correct order", () => {
		const order = [];
		const a = { id: "a" };
		traverseDestructuringAssignmentProperties(
			[a],
			() => order.push("leaf"),
			() => order.push("enter"),
			() => order.push("exit")
		);
		expect(order).toEqual(["enter", "leaf", "exit"]);
	});

	it("calls enter and exit but not leaf for a pattern property with children", () => {
		const order = [];
		const child = { id: "child" };
		const parent = { id: "parent", pattern: [child] };
		traverseDestructuringAssignmentProperties(
			[parent],
			stack => order.push("leaf:" + stack.length),
			stack => order.push("enter:" + stack.length),
			stack => order.push("exit:" + stack.length)
		);
		expect(order).toEqual([
			"enter:1",
			"enter:2",
			"leaf:2",
			"exit:2",
			"exit:1"
		]);
	});

	it("works with an empty pattern (treated as pattern, no leaf call)", () => {
		const prop = { id: "x", pattern: [] };
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[prop],
			onLeftNode,
			enterNode,
			exitNode
		);
		// an empty array is truthy, so it is treated as a pattern
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("supports iterable patterns such as Sets", () => {
		const child = { id: "child" };
		const parent = { id: "parent", pattern: new Set([child]) };
		const leafs = [];
		traverseDestructuringAssignmentProperties([parent], stack =>
			leafs.push(stack.map(p => p.id))
		);
		expect(leafs).toEqual([["parent", "child"]]);
	});

	it("uses and empties the provided stack", () => {
		const stack = [];
		const a = { id: "a" };
		let during;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				during = s;
			},
			undefined,
			undefined,
			stack
		);
		expect(during).toBe(stack);
		expect(stack).toEqual([]);
	});

	it("preserves existing items in a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		let snapshot;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				snapshot = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(snapshot).toEqual([base, a]);
		expect(stack).toEqual([base]);
	});

	it("works with only exitNode provided", () => {
		const a = { id: "a" };
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});
});
