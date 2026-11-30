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

	it("calls onLeftNode for each leaf property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("recurses into nested patterns and exposes the full stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const e = { id: "e" };
		const a = { id: "a", pattern: [b] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([["a", "b", "c"], ["a", "b", "d"], ["e"]]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0][1]).toBe(leaf);
	});

	it("calls enterNode and exitNode in the correct order", () => {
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

	it("works when callbacks are omitted or undefined", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() =>
			traverseDestructuringAssignmentProperties([a])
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

	it("works with only enterNode provided", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enterNode);
		expect(enterNode).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode provided", () => {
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

	it("leaves the stack empty after traversal when a stack is provided", () => {
		const stack = [];
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties(
			[a],
			jest.fn(),
			jest.fn(),
			jest.fn(),
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses a provided initial stack as a prefix", () => {
		const root = { id: "root" };
		const stack = [root];
		const a = { id: "a" };
		let captured;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				captured = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(captured).toEqual([root, a]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const instances = new Set();
		const record = s => instances.add(s);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(instances.size).toBe(1);
	});

	it("treats an empty pattern array as a pattern (truthy) and not a leaf", () => {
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

	it("works with any iterable of properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const set = new Set([a, b]);
		const seen = [];
		traverseDestructuringAssignmentProperties(set, stack => {
			seen.push(stack[stack.length - 1].id);
		});
		expect(seen).toEqual(["a", "b"]);
	});
});
