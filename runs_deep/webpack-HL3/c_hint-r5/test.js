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

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("recurses into patterns and does not call onLeftNode for non-leaf nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: new Set([c]) };
		const a = { id: "a", pattern: new Set([b]) };
		const seen = [];
		const onLeftNode = jest.fn(stack => seen.push([...stack]));
		traverseDestructuringAssignmentProperties([a], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(seen).toEqual([[a, b, c]]);
	});

	it("calls enterNode and exitNode in the right order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: new Set([c]) };
		const d = { id: "d" };
		const a = { id: "a", pattern: new Set([b]) };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, d],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"exit:a",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("uses the same stack array for all callbacks and leaves it empty after", () => {
		const stacks = new Set();
		const b = { id: "b" };
		const a = { id: "a", pattern: new Set([b]) };
		const record = stack => stacks.add(stack);
		const stack = [];
		traverseDestructuringAssignmentProperties([a], record, record, record, stack);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("uses an existing stack passed in as prefix", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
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
		expect(captured).toEqual([root, a]);
		expect(stack).toEqual([root]);
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a" };
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enterNode);
		expect(enterNode).toHaveBeenCalledTimes(1);

		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("treats a property with an empty pattern set as non-leaf", () => {
		const a = { id: "a", pattern: new Set() };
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
