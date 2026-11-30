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

	it("does not throw when no callbacks are supplied", () => {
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

	it("traverses nested patterns and builds up the stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const left = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			left.push(stack.map(p => p.id));
		});
		expect(left).toEqual([["a", "b", "c"]]);
	});

	it("calls enter, leaf and exit in the correct order", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const e = { id: "e" };
		const a = { id: "a", pattern: [b] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, e],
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
			"enter:abd",
			"leaf:abd",
			"exit:abd",
			"exit:ab",
			"exit:a",
			"enter:e",
			"leaf:e",
			"exit:e"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeftNode = jest.fn();
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
	});

	it("empties the stack after traversal and uses a shared stack", () => {
		const stacks = new Set();
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			undefined,
			undefined,
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("keeps existing entries of a provided stack", () => {
		const base = { id: "base" };
		const a = { id: "a" };
		const stack = [base];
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
		expect(captured).toEqual([base, a]);
		expect(stack).toEqual([base]);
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

	it("supports iterables such as Set", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([a, b]), onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(2);
	});
});
