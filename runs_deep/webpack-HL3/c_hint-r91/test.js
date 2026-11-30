const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties array", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("does not throw when no callbacks are provided", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("calls enter, leaf and exit in the correct order for nested patterns", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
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
			"enter:a.d",
			"leaf:a.d",
			"exit:a.d",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toBeDefined();
	});

	it("works with only enterNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const exited = [];
		traverseDestructuringAssignmentProperties([a], undefined, undefined, stack =>
			exited.push(stack.length)
		);
		expect(exited).toEqual([2, 1]);
	});

	it("uses and restores a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => lengths.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("leaves the default stack empty after traversal (same stack array during callbacks)", () => {
		const arrays = new Set();
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties(
			[a],
			s => arrays.add(s),
			s => arrays.add(s),
			s => arrays.add(s)
		);
		expect(arrays.size).toBe(1);
		const [shared] = [...arrays];
		expect(shared).toEqual([]);
	});

	it("treats an empty pattern array as a pattern (truthy) and not a leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("processes siblings in order", () => {
		const props = [{ id: 1 }, { id: 2 }, { id: 3 }];
		const ids = [];
		traverseDestructuringAssignmentProperties(props, s =>
			ids.push(s[s.length - 1].id)
		);
		expect(ids).toEqual([1, 2, 3]);
	});
});
