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

	it("does not throw when no callbacks are given", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for flat leaf properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns with the full stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([["a", "b", "c"], ["a", "b", "d"], ["e"]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toContain(leaf);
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

	it("works with only enterNode and exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			enterNode,
			exitNode
		);
		expect(enterNode).toHaveBeenCalledTimes(2);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});

	it("empties the stack after traversal when using a provided stack", () => {
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }],
			jest.fn(),
			jest.fn(),
			jest.fn(),
			stack
		);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
		const root = { id: "root" };
		const stack = [root];
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const instances = new Set();
		const track = s => instances.add(s);
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }],
			track,
			track,
			track
		);
		expect(instances.size).toBe(1);
	});

	it("supports iterables such as Set for properties and patterns", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: new Set([inner]) };
		const leaves = [];
		traverseDestructuringAssignmentProperties(new Set([outer]), stack =>
			leaves.push(stack.map(p => p.id))
		);
		expect(leaves).toEqual([["outer", "inner"]]);
	});
});
