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

	it("calls onLeftNode for leaf properties without pattern", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and maintains the stack", () => {
		const leaf1 = { id: "leaf1" };
		const leaf2 = { id: "leaf2" };
		const mid = { id: "mid", pattern: [leaf1] };
		const root = { id: "root", pattern: [mid, leaf2] };
		const other = { id: "other" };

		const events = [];
		const snapshot = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[root, other],
			stack => events.push(`leaf:${snapshot(stack)}`),
			stack => events.push(`enter:${snapshot(stack)}`),
			stack => events.push(`exit:${snapshot(stack)}`)
		);

		expect(events).toEqual([
			"enter:root",
			"enter:root.mid",
			"enter:root.mid.leaf1",
			"leaf:root.mid.leaf1",
			"exit:root.mid.leaf1",
			"exit:root.mid",
			"enter:root.leaf2",
			"leaf:root.leaf2",
			"exit:root.leaf2",
			"exit:root",
			"enter:other",
			"leaf:other",
			"exit:other"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const root = { id: "root", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([root], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toContain;
	});

	it("works with optional callbacks omitted", () => {
		const leaf = { id: "leaf" };
		const root = { id: "root", pattern: [leaf] };
		expect(() =>
			traverseDestructuringAssignmentProperties([root])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([root], undefined, undefined)
		).not.toThrow();
	});

	it("leaves the stack empty after traversal", () => {
		const leaf = { id: "leaf" };
		const root = { id: "root", pattern: [leaf] };
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[root],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses a provided initial stack and preserves existing entries", () => {
		const base = { id: "base" };
		const leaf = { id: "leaf" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[base, leaf]]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array to all callbacks", () => {
		const leaf = { id: "leaf" };
		const stacks = [];
		traverseDestructuringAssignmentProperties(
			[leaf],
			s => stacks.push(s),
			s => stacks.push(s),
			s => stacks.push(s)
		);
		expect(stacks).toHaveLength(3);
		expect(stacks[0]).toBe(stacks[1]);
		expect(stacks[1]).toBe(stacks[2]);
	});

	it("treats a property with an empty pattern as non-leaf", () => {
		const root = { id: "root", pattern: [] };
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[root],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});
});
