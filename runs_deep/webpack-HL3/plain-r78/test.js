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

	it("calls onLeftNode for leaf properties without a pattern", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("calls enter, leaf and exit callbacks in order", () => {
		const a = { id: "a" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push(["leaf", stack.length]),
			stack => events.push(["enter", stack.length]),
			stack => events.push(["exit", stack.length])
		);
		expect(events).toEqual([
			["enter", 1],
			["leaf", 1],
			["exit", 1]
		]);
	});

	it("recurses into nested patterns and does not call onLeftNode for nodes with pattern", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const events = [];
		const snapshot = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push("leaf:" + snapshot(stack)),
			stack => events.push("enter:" + snapshot(stack)),
			stack => events.push("exit:" + snapshot(stack))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"exit:a"
		]);
	});

	it("handles siblings and nested properties, popping the stack properly", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const z = { id: "z" };
		const a = { id: "a", pattern: [x, y] };
		const events = [];
		const snapshot = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[a, z],
			stack => events.push("leaf:" + snapshot(stack)),
			stack => events.push("enter:" + snapshot(stack)),
			stack => events.push("exit:" + snapshot(stack))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.x",
			"leaf:a.x",
			"exit:a.x",
			"enter:a.y",
			"leaf:a.y",
			"exit:a.y",
			"exit:a",
			"enter:z",
			"leaf:z",
			"exit:z"
		]);
	});

	it("works when optional callbacks are omitted", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() => traverseDestructuringAssignmentProperties([a])).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([a], undefined, undefined, undefined)
		).not.toThrow();
	});

	it("works with only enterNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enterNode);
		expect(enterNode).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});

	it("uses the provided stack and leaves it empty afterwards", () => {
		const a = { id: "a" };
		const existing = { id: "existing" };
		const stack = [existing];
		let seenInLeaf;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				seenInLeaf = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(seenInLeaf).toEqual([existing, a]);
		expect(stack).toEqual([existing]);
	});

	it("passes the same stack instance to all callbacks", () => {
		const a = { id: "a" };
		const stacks = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.push(s),
			s => stacks.push(s),
			s => stacks.push(s)
		);
		expect(stacks).toHaveLength(3);
		expect(stacks[0]).toBe(stacks[1]);
		expect(stacks[1]).toBe(stacks[2]);
		expect(stacks[0]).toEqual([]);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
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

	it("works with a Set as properties and a Set as pattern", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: new Set([b]) };
		const leaves = [];
		traverseDestructuringAssignmentProperties(new Set([a]), stack =>
			leaves.push(stack.map(p => p.id))
		);
		expect(leaves).toEqual([["a", "b"]]);
	});
});
