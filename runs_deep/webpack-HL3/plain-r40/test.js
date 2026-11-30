const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and maintains stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: new Set([c, d]) };
		const a = { id: "a" };
		const events = [];
		const snap = (type, stack) =>
			events.push([type, stack.map(p => p.id).join(".")]);
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => snap("leaf", stack),
			stack => snap("enter", stack),
			stack => snap("exit", stack)
		);
		expect(events).toEqual([
			["enter", "a"],
			["leaf", "a"],
			["exit", "a"],
			["enter", "b"],
			["enter", "b.c"],
			["leaf", "b.c"],
			["exit", "b.c"],
			["enter", "b.d"],
			["leaf", "b.d"],
			["exit", "b.d"],
			["exit", "b"]
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain(leaf);
	});

	it("works without any callbacks", () => {
		const props = [{ pattern: [{}] }, {}];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a" };
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(1);
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("empties the stack after traversal and uses a provided stack", () => {
		const stack = [];
		const props = [{ pattern: [{}, {}] }];
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);

		const base = { id: "base" };
		const prefilled = [base];
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[{}],
			s => lengths.push(s.length),
			undefined,
			undefined,
			prefilled
		);
		expect(lengths).toEqual([2]);
		expect(prefilled).toEqual([base]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = new Set();
		const props = [{ pattern: [{}] }];
		traverseDestructuringAssignmentProperties(
			props,
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
	});
});
