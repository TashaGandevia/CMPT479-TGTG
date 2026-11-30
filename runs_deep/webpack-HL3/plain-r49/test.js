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

	it("calls onLeftNode for leaf properties, in order", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and maintains the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const e = { id: "e" };
		const a = { id: "a", pattern: [b, e] };
		const events = [];
		const snap = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push(`leaf:${snap(stack)}`),
			stack => events.push(`enter:${snap(stack)}`),
			stack => events.push(`exit:${snap(stack)}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"enter:a.b.d",
			"leaf:a.b.d",
			"exit:a.b.d",
			"exit:a.b",
			"enter:a.e",
			"leaf:a.e",
			"exit:a.e",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toEqual([]);
	});

	it("works when callbacks are omitted", () => {
		const p = { id: "p", pattern: [{ id: "q" }] };
		expect(() =>
			traverseDestructuringAssignmentProperties([p])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([p], undefined, undefined)
		).not.toThrow();
	});

	it("only calls enter/exit when provided without onLeftNode", () => {
		const p = { id: "p" };
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[p],
			undefined,
			enterNode,
			exitNode
		);
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("uses a provided stack and leaves it as it was", () => {
		const base = { id: "base" };
		const stack = [base];
		const p = { id: "p" };
		let observed;
		traverseDestructuringAssignmentProperties(
			[p],
			s => {
				observed = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(observed).toEqual([base, p]);
		expect(stack).toEqual([base]);
	});

	it("empties the stack after traversal", () => {
		const stack = [];
		const tree = [{ id: 1, pattern: [{ id: 2 }, { id: 3, pattern: [{ id: 4 }] }] }];
		traverseDestructuringAssignmentProperties(
			tree,
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toHaveLength(0);
	});

	it("supports Set iterables as properties and patterns", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: new Set([leaf]) };
		const seen = [];
		traverseDestructuringAssignmentProperties(new Set([parent]), stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["parent", "leaf"]]);
	});
});
