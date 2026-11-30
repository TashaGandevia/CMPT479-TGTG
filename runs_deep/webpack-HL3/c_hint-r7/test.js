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

	it("calls onLeftNode for each leaf property with a stack of that property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("works when no callbacks are provided", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() => traverseDestructuringAssignmentProperties([a])).not.toThrow();
	});

	it("traverses nested patterns and builds a stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const leafStacks = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			leafStacks.push(stack.map(p => p.id));
		});
		expect(leafStacks).toEqual([
			["a", "b", "c"],
			["a", "d"]
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const root = { id: "root", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([root], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
	});

	it("calls enterNode and exitNode in the right order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push("leaf:" + stack.map(p => p.id).join("")),
			stack => events.push("enter:" + stack.map(p => p.id).join("")),
			stack => events.push("exit:" + stack.map(p => p.id).join(""))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:ab",
			"enter:abc",
			"leaf:abc",
			"exit:abc",
			"exit:ab",
			"enter:ad",
			"leaf:ad",
			"exit:ad",
			"exit:a"
		]);
	});

	it("calls enterNode and exitNode for pattern nodes too", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enterNode, exitNode);
		expect(enterNode).toHaveBeenCalledTimes(2);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		const a = { id: "a", pattern: [{ id: "b" }, { id: "c" }] };
		traverseDestructuringAssignmentProperties(
			[a],
			() => {},
			() => {},
			() => {},
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses the provided stack as a prefix", () => {
		const prefix = { id: "prefix" };
		const stack = [prefix];
		const a = { id: "a" };
		let captured;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				captured = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(captured).toEqual([prefix, a]);
		expect(stack).toEqual([prefix]);
	});

	it("passes the same stack array instance to all callbacks", () => {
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
	});

	it("treats an empty pattern array as a pattern (not a leaf)", () => {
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
});
