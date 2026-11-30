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
		const snapshot = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push(`leaf:${snapshot(stack)}`),
			stack => events.push(`enter:${snapshot(stack)}`),
			stack => events.push(`exit:${snapshot(stack)}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"enter:a.b.d",
			"leaf:a.b.d",
			"exit:a.b.d",
			"exit:a.b",
			"enter:a.e",
			"leaf:a.e",
			"exit:a.e",
			"exit:a"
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

	it("works without optional callbacks", () => {
		const p = { pattern: [{}] };
		expect(() =>
			traverseDestructuringAssignmentProperties([p])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([p], undefined, undefined, undefined)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const p = { pattern: [{}] };
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties([p], undefined, enterNode);
		expect(enterNode).toHaveBeenCalledTimes(2);
		traverseDestructuringAssignmentProperties([p], undefined, undefined, exitNode);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});

	it("leaves the stack empty after traversal when a stack is provided", () => {
		const stack = [];
		const p = { pattern: [{}, {}] };
		traverseDestructuringAssignmentProperties(
			[p],
			jest.fn(),
			jest.fn(),
			jest.fn(),
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses a provided initial stack as prefix", () => {
		const base = { id: "base" };
		const stack = [base];
		const p = { id: "p" };
		let captured;
		traverseDestructuringAssignmentProperties(
			[p],
			s => {
				captured = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(captured).toEqual([base, p]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array to all callbacks", () => {
		const p = { pattern: [{}] };
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([p], record, record, record);
		expect(stacks.size).toBe(1);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const p = { pattern: [] };
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[p],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});
});
