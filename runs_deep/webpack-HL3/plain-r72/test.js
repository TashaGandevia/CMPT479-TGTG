const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("should do nothing for empty properties", () => {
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

	it("should call onLeftNode for each leaf property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("should traverse nested patterns with full stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: new Set([c, d]) };
		const e = { id: "e" };
		const a = { id: "a", pattern: [b, e] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.b.d", "a.e"]);
	});

	it("should call enter and exit in the right order, including for non-leaf nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b],
			stack => events.push(`leaf:${stack.map(p => p.id).join("")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join("")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join("")}`)
		);
		expect(events).toEqual([
			"enter:b",
			"enter:bc",
			"leaf:bc",
			"exit:bc",
			"exit:b"
		]);
	});

	it("should not call onLeftNode for nodes with a pattern", () => {
		const onLeftNode = jest.fn();
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toContain(inner);
	});

	it("should work without any callbacks", () => {
		const props = [{ pattern: [{}] }, {}];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("should work when only some callbacks are provided", () => {
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		const props = [{ pattern: [{}] }, {}];
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			enterNode,
			undefined
		);
		expect(enterNode).toHaveBeenCalledTimes(3);
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(3);
	});

	it("should leave the stack empty after traversal and use the passed stack", () => {
		const stack = [];
		const a = { pattern: [{}] };
		const enterNode = jest.fn(s => {
			expect(s).toBe(stack);
		});
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			enterNode,
			undefined,
			stack
		);
		expect(enterNode).toHaveBeenCalledTimes(2);
		expect(stack).toEqual([]);
	});

	it("should preserve existing entries in a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const leaf = { id: "leaf" };
		let snapshot;
		traverseDestructuringAssignmentProperties(
			[leaf],
			s => {
				snapshot = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(snapshot).toEqual([base, leaf]);
		expect(stack).toEqual([base]);
	});

	it("should treat an empty pattern as a non-leaf", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ pattern: [] }],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});
});
