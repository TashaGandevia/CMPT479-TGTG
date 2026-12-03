const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(new Set(), onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("does nothing for an empty array", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft);
		expect(onLeft).not.toHaveBeenCalled();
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

	it("traverses nested patterns with a growing stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: new Set([c]) };
		const a = { id: "a", pattern: new Set([b]) };
		const d = { id: "d" };
		const leaves = [];
		const events = [];
		traverseDestructuringAssignmentProperties(
			new Set([a, d]),
			stack => leaves.push(stack.map(p => p.id).join(".")),
			stack => events.push("enter " + stack.map(p => p.id).join(".")),
			stack => events.push("exit " + stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a.b.c", "d"]);
		expect(events).toEqual([
			"enter a",
			"enter a.b",
			"enter a.b.c",
			"exit a.b.c",
			"exit a.b",
			"exit a",
			"enter d",
			"exit d"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([parent, leaf]);
	});

	it("works when callbacks are omitted", () => {
		const p = { pattern: [{}] };
		expect(() =>
			traverseDestructuringAssignmentProperties([p])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([p], undefined, undefined, undefined)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const p = { id: 1, pattern: [{ id: 2 }] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([p], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([p], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array and leaves it empty afterwards", () => {
		const stacks = new Set();
		const stack = [];
		const p = { pattern: [{}] };
		traverseDestructuringAssignmentProperties(
			[p],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("respects a pre-populated stack", () => {
		const root = { id: "root" };
		const stack = [root];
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
		expect(snapshot).toEqual([root, leaf]);
		expect(stack).toEqual([root]);
	});

	it("treats a property with an empty pattern as non-leaf", () => {
		const p = { pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([p], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("calls enter before leaf and exit after leaf", () => {
		const order = [];
		traverseDestructuringAssignmentProperties(
			[{}],
			() => order.push("leaf"),
			() => order.push("enter"),
			() => order.push("exit")
		);
		expect(order).toEqual(["enter", "leaf", "exit"]);
	});
});
