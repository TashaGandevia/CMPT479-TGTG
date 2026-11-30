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
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => seen.push(stack.map(p => p.id))
		);
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns with a growing stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: new Set([c, d]) };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, e], stack =>
			seen.push(stack.map(p => p.id).join("."))
		);
		expect(seen).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("calls enterNode and exitNode in order for every node", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, a],
			stack => events.push("leaf:" + stack.map(p => p.id).join("")),
			stack => events.push("enter:" + stack.map(p => p.id).join("")),
			stack => events.push("exit:" + stack.map(p => p.id).join(""))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:bc",
			"leaf:bc",
			"exit:bc",
			"exit:b",
			"enter:a",
			"leaf:a",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([b], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("works when callbacks are omitted", () => {
		const b = { id: "b", pattern: [{ id: "c" }] };
		expect(() =>
			traverseDestructuringAssignmentProperties([b, { id: "a" }])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				[b],
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("leaves the stack empty after traversal and uses the provided stack", () => {
		const stack = [];
		const b = { id: "b", pattern: [{ id: "c" }] };
		traverseDestructuringAssignmentProperties([b], undefined, undefined, undefined, stack);
		expect(stack).toEqual([]);
	});

	it("respects a pre-populated stack", () => {
		const root = { id: "root" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "x"]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const instances = new Set();
		const b = { id: "b", pattern: [{ id: "c" }] };
		traverseDestructuringAssignmentProperties(
			[b],
			s => instances.add(s),
			s => instances.add(s),
			s => instances.add(s)
		);
		expect(instances.size).toBe(1);
	});
});
