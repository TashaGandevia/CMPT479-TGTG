const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for flat properties with the current property on the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const e = { id: "e" };
		const a = { id: "a", pattern: [b] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const sibling = { id: "sibling" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[parent, sibling],
			stack => events.push("left:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:parent",
			"enter:parent.leaf",
			"left:parent.leaf",
			"exit:parent.leaf",
			"exit:parent",
			"enter:sibling",
			"left:sibling",
			"exit:sibling"
		]);
	});

	it("works when callbacks are omitted", () => {
		const props = [{ pattern: [{}] }, {}];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				props,
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only enterNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const order = [];
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			stack => order.push(stack.length)
		);
		expect(order).toEqual([2, 1]);
	});

	it("empties the stack after traversal and uses the same stack array for all calls", () => {
		const stack = [];
		const refs = new Set();
		const props = [{ pattern: [{}, {}] }, {}];
		traverseDestructuringAssignmentProperties(
			props,
			s => refs.add(s),
			s => refs.add(s),
			s => refs.add(s),
			stack
		);
		expect(stack).toEqual([]);
		expect(refs.size).toBe(1);
		expect(refs.has(stack)).toBe(true);
	});

	it("preserves existing items in a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			s => lengths.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([["base", "x"]]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with an empty pattern array as having a pattern", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ pattern: [] }],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with iterables such as Set", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([a, b]), onLeft);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});
});
