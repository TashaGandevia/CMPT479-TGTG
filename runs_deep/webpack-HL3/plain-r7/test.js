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

	it("calls onLeftNode for leaf properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("handles nested patterns with a growing stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const seen = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a, b, c]]);
	});

	it("calls enter, leaf and exit in the right order", () => {
		const leaf1 = { id: "leaf1" };
		const leaf2 = { id: "leaf2" };
		const parent = { id: "parent", pattern: [leaf1, leaf2] };
		const sibling = { id: "sibling" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[parent, sibling],
			stack => events.push(`left:${stack.map(p => p.id).join(">")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join(">")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join(">")}`)
		);
		expect(events).toEqual([
			"enter:parent",
			"enter:parent>leaf1",
			"left:parent>leaf1",
			"exit:parent>leaf1",
			"enter:parent>leaf2",
			"left:parent>leaf2",
			"exit:parent>leaf2",
			"exit:parent",
			"enter:sibling",
			"left:sibling",
			"exit:sibling"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("works without any callbacks", () => {
		const parent = { pattern: [{}, { pattern: [{}] }] };
		expect(() =>
			traverseDestructuringAssignmentProperties([parent])
		).not.toThrow();
	});

	it("works with only exitNode", () => {
		const a = { id: "a" };
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		const a = { pattern: [{}, {}] };
		traverseDestructuringAssignmentProperties(
			[a, {}],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses the provided initial stack", () => {
		const base = { id: "base" };
		const a = { id: "a" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const a = { pattern: [{}] };
		const stacks = new Set();
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
	});
});
