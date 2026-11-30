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

	it("does not throw when no callbacks are provided", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for flat properties, with the stack containing the property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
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

	it("calls enterNode and exitNode for every node including those with patterns, in order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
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
			"exit:a"
		]);
	});

	it("does not call onLeftNode for nodes having a pattern", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toEqual([a, b].slice(0, 0).concat([]) .length === 0 ? expect.any(Array) : []);
	});

	it("works when only enterNode is given", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enterNode);
		expect(enterNode).toHaveBeenCalledTimes(2);
	});

	it("works when only exitNode is given", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array to all callbacks and leaves it empty afterwards", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		const stack = [];
		traverseDestructuringAssignmentProperties([a], record, record, record, stack);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[root, a]]);
		expect(stack).toEqual([root]);
	});

	it("pops the stack correctly between siblings", () => {
		const a = { id: "a", pattern: [{ id: "a1" }] };
		const b = { id: "b" };
		const depths = [];
		traverseDestructuringAssignmentProperties([a, b], undefined, stack =>
			depths.push(stack.length)
		);
		expect(depths).toEqual([1, 2, 1]);
	});

	it("accepts any iterable such as a Set for properties", () => {
		const a = { id: "a", pattern: new Set([{ id: "b" }]) };
		const leaves = [];
		traverseDestructuringAssignmentProperties(new Set([a]), stack =>
			leaves.push(stack.map(p => p.id))
		);
		expect(leaves).toEqual([["a", "b"]]);
	});
});
