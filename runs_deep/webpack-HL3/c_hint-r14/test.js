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

	it("traverses nested patterns and keeps the stack path", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([
			["a", "b", "c"],
			["a", "b", "d"],
			["e"]
		]);
	});

	it("calls enterNode and exitNode in the correct order for all nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, a],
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
			"enter:a",
			"leaf:a",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeftNode = jest.fn();
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		traverseDestructuringAssignmentProperties(props, onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0].map(p => p.id)).toEqual(["a", "b"]);
	});

	it("works with enterNode only and exitNode only", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		const entered = [];
		traverseDestructuringAssignmentProperties(props, undefined, stack =>
			entered.push(stack.length)
		);
		expect(entered).toEqual([1, 2]);

		const exited = [];
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			stack => exited.push(stack.length)
		);
		expect(exited).toEqual([2, 1]);
	});

	it("uses and restores a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("leaves the default stack empty after traversal (stack passed is same reference)", () => {
		const refs = new Set();
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		traverseDestructuringAssignmentProperties(props, s => refs.add(s));
		expect(refs.size).toBe(1);
		const [stack] = [...refs];
		expect(stack).toEqual([]);
	});

	it("accepts any iterable for properties and patterns", () => {
		const leaves = [];
		const props = new Set([{ id: "a", pattern: new Set([{ id: "b" }]) }]);
		traverseDestructuringAssignmentProperties(props, s =>
			leaves.push(s.map(p => p.id))
		);
		expect(leaves).toEqual([["a", "b"]]);
	});

	it("treats an empty pattern (truthy) as a pattern, not a leaf", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeftNode,
			enterNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
	});
});
