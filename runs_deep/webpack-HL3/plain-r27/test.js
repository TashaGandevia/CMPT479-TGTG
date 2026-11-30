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

	it("calls onLeftNode for leaf properties with stack containing the property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => seen.push([...stack])
		);
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and builds up the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: new Set([c, d]) };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack =>
			leaves.push(stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("calls enter and exit in the right order, onLeftNode only for leaves", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b],
			stack => events.push("leaf:" + stack.map(p => p.id).join("")),
			stack => events.push("enter:" + stack.map(p => p.id).join("")),
			stack => events.push("exit:" + stack.map(p => p.id).join(""))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:bc",
			"leaf:bc",
			"exit:bc",
			"exit:b"
		]);
	});

	it("works without any callbacks", () => {
		const p = { id: "p", pattern: [{ id: "q" }] };
		expect(() =>
			traverseDestructuringAssignmentProperties([p])
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const p = { id: "p", pattern: [{ id: "q" }] };
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([p], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		traverseDestructuringAssignmentProperties([p], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("leaves the stack empty after traversal and uses a provided stack", () => {
		const stack = [];
		const p = { id: "p", pattern: [{ id: "q" }] };
		traverseDestructuringAssignmentProperties(
			[p],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);

		const base = { id: "base" };
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			s => lengths.push(s.map(n => n.id)),
			undefined,
			undefined,
			[base]
		);
		expect(lengths).toEqual([["base", "x"]]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = new Set();
		const p = { id: "p", pattern: [{ id: "q" }] };
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([p], record, record, record);
		expect(stacks.size).toBe(1);
	});
});
