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

	it("calls onLeftNode for leaf properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("does not throw when no callbacks are provided", () => {
		const a = { id: "a", pattern: new Set([{ id: "b" }]) };
		expect(() =>
			traverseDestructuringAssignmentProperties([a])
		).not.toThrow();
	});

	it("traverses nested patterns with a growing stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const leafStacks = [];
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => leafStacks.push(stack.slice()),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(leafStacks).toEqual([[a, b, c]]);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"exit:a"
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

	it("handles siblings and nested properties in order", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const z = { id: "z" };
		const a = { id: "a", pattern: [x, y] };
		const events = [];
		const fmt = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[a, z],
			stack => events.push("leaf:" + fmt(stack)),
			stack => events.push("enter:" + fmt(stack)),
			stack => events.push("exit:" + fmt(stack))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.x",
			"leaf:a.x",
			"exit:a.x",
			"enter:a.y",
			"leaf:a.y",
			"exit:a.y",
			"exit:a",
			"enter:z",
			"leaf:z",
			"exit:z"
		]);
	});

	it("passes the same stack array to all callbacks and empties it at the end", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toHaveLength(0);
	});

	it("uses a provided stack as a prefix", () => {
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

	it("treats an empty pattern array as a non-leaf (no onLeftNode call)", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with iterables such as Set", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const ids = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), stack =>
			ids.push(stack[stack.length - 1].id)
		);
		expect(ids).toEqual(["a", "b"]);
	});
});
