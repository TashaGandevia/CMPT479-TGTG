const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([])).toBeUndefined();
	});

	it("does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("works without any callbacks", () => {
		const props = [{ id: "a" }, { id: "b", pattern: new Set([{ id: "c" }]) }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for flat leaf properties with stack of one", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
		expect(seen[0][0]).toBe(a);
		expect(seen[1][0]).toBe(b);
	});

	it("traverses nested patterns and passes the full stack to onLeftNode", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a, b, c], [a, b, d], [e]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enterNode and exitNode in the right order", () => {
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

	it("calls enterNode and exitNode for leaf and non-leaf nodes without onLeftNode", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter, exit);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const a = { id: "a" };
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(1);
		expect(exit.mock.calls[0][0]).toEqual([a]);
	});

	it("shares the same stack array across callbacks and empties it at the end", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(stacks.size).toBe(1);
		const [stack] = [...stacks];
		expect(stack).toEqual([]);
	});

	it("uses a provided stack and preserves existing entries", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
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

	it("supports iterables such as Sets for patterns", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const parent = { id: "p", pattern: new Set([x, y]) };
		const seen = [];
		traverseDestructuringAssignmentProperties(new Set([parent]), s =>
			seen.push(s.map(p => p.id).join("."))
		);
		expect(seen).toEqual(["p.x", "p.y"]);
	});

	it("treats a property with falsy pattern as a leaf", () => {
		const a = { id: "a", pattern: undefined };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});
});
