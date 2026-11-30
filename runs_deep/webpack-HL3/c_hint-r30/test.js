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

	it("works without any callbacks", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("traverses nested patterns with a growing stack", () => {
		const props = [
			{
				id: "a",
				pattern: [{ id: "b" }, { id: "c", pattern: [{ id: "d" }] }]
			},
			{ id: "e" }
		];
		const leaves = [];
		traverseDestructuringAssignmentProperties(props, stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("calls enter/exit for all nodes in the right order, onLeftNode only for leaves", () => {
		const props = [
			{ id: "a", pattern: [{ id: "b" }] },
			{ id: "c" }
		];
		const events = [];
		const path = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			props,
			stack => events.push(`leaf ${path(stack)}`),
			stack => events.push(`enter ${path(stack)}`),
			stack => events.push(`exit ${path(stack)}`)
		);
		expect(events).toEqual([
			"enter a",
			"enter a.b",
			"leaf a.b",
			"exit a.b",
			"exit a",
			"enter c",
			"leaf c",
			"exit c"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeftNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
	});

	it("passes the same stack array to all callbacks and leaves it empty afterwards", () => {
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack as a base and restores it", () => {
		const base = { id: "base" };
		const stack = [base];
		const leaves = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "a" }],
			s => leaves.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(leaves).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("passes the property objects themselves in the stack", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		let captured;
		traverseDestructuringAssignmentProperties([outer], stack => {
			captured = [...stack];
		});
		expect(captured[0]).toBe(outer);
		expect(captured[1]).toBe(inner);
	});

	it("works with Set iterables as properties", () => {
		const leaves = [];
		traverseDestructuringAssignmentProperties(
			new Set([{ id: "x", pattern: new Set([{ id: "y" }]) }]),
			stack => leaves.push(stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["x.y"]);
	});
});
