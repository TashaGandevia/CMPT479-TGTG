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

	it("calls onLeftNode for flat properties without pattern", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns with a growing stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, e],
			stack => leaves.push(stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a.b.c", "a.b.d", "e"]);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"exit:a.b.c",
			"enter:a.b.d",
			"exit:a.b.d",
			"exit:a.b",
			"exit:a",
			"enter:e",
			"exit:e"
		]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toEqual([]);
	});

	it("works when callbacks are omitted", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() =>
			traverseDestructuringAssignmentProperties([a])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([a], undefined, undefined, undefined)
		).not.toThrow();
	});

	it("works with only enterNode", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const entered = [];
		traverseDestructuringAssignmentProperties([a], undefined, stack =>
			entered.push(stack.length)
		);
		expect(entered).toEqual([1, 2]);
	});

	it("works with only exitNode", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			stack => exited.push(stack.map(p => p.id).join("."))
		);
		expect(exited).toEqual(["a.b", "a"]);
	});

	it("uses and restores a provided stack", () => {
		const pre = { id: "pre" };
		const a = { id: "a" };
		const stack = [pre];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["pre", "a"]]);
		expect(stack).toEqual([pre]);
	});

	it("leaves the stack empty after traversal", () => {
		const a = { id: "a", pattern: [{ id: "b", pattern: [{ id: "c" }] }] };
		let lastStack;
		traverseDestructuringAssignmentProperties([a], stack => {
			lastStack = stack;
		});
		expect(lastStack).toEqual([]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stacks = new Set();
		const add = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([a], add, add, add);
		expect(stacks.size).toBe(1);
	});

	it("supports iterables such as Set", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), stack =>
			seen.push(stack[stack.length - 1].id)
		);
		expect(seen).toEqual(["a", "b"]);
	});
});
