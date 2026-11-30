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
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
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

	it("traverses nested patterns and keeps the stack path", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([["a", "b", "c"], ["a", "d"]]);
	});

	it("calls enter and exit in the correct order and does not call onLeftNode for non-leaves", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b"
		]);
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("empties the stack after traversal", () => {
		const stack = [];
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses a provided initial stack as prefix", () => {
		const root = { id: "root" };
		const stack = [root];
		const a = { id: "a" };
		let seen;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				seen = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([root, a]);
		expect(stack).toEqual([root]);
	});

	it("treats a property with an empty pattern as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const leaf = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], leaf, enter, exit);
		expect(leaf).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("passes the same stack array instance to callbacks", () => {
		const stacks = new Set();
		const a = { id: "a", pattern: [{ id: "b" }] };
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(stacks.size).toBe(1);
	});
});
