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

	it("does not throw when no callbacks are given", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const snapshots = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			snapshots.push([...stack]);
		});
		expect(snapshots).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const leafPaths = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			leafPaths.push(stack.map(p => p.id));
		});
		expect(leafPaths).toEqual([
			["a", "b", "c"],
			["a", "d"]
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

	it("calls enter and exit in correct order for each node", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("works with only enterNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const ids = [];
		traverseDestructuringAssignmentProperties([a], undefined, stack =>
			ids.push(stack[stack.length - 1].id)
		);
		expect(ids).toEqual(["a", "b"]);
	});

	it("works with only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const ids = [];
		traverseDestructuringAssignmentProperties([a], undefined, undefined, stack =>
			ids.push(stack[stack.length - 1].id)
		);
		expect(ids).toEqual(["b", "a"]);
	});

	it("empties the stack after traversal and uses the provided stack", () => {
		const stack = [];
		const a = { id: "a", pattern: [{ id: "b" }] };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s),
			undefined,
			undefined,
			stack
		);
		expect(stack).toHaveLength(0);
		expect(seen[0]).toBe(stack);
	});

	it("preserves existing items in a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			s => lengths.push(s.length),
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([2]);
		expect(stack).toEqual([base]);
	});

	it("treats an empty pattern array as a pattern (no onLeftNode call)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeft,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});
});
