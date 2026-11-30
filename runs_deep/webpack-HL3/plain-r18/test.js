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

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("recurses into nested patterns and keeps the stack path", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("calls enter and exit in the right order and not onLeftNode for patterns", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const events = [];
		const path = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[b],
			stack => events.push("leaf:" + path(stack)),
			stack => events.push("enter:" + path(stack)),
			stack => events.push("exit:" + path(stack))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b"
		]);
	});

	it("works when callbacks are omitted", () => {
		const b = { id: "b", pattern: [{ id: "c" }] };
		expect(() =>
			traverseDestructuringAssignmentProperties([b, { id: "x" }])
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

	it("works with only some callbacks", () => {
		const enter = jest.fn();
		const b = { id: "b", pattern: [{ id: "c" }] };
		traverseDestructuringAssignmentProperties([b], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([b], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("leaves the provided stack empty afterwards", () => {
		const stack = [];
		const b = { id: "b", pattern: [{ id: "c" }] };
		traverseDestructuringAssignmentProperties(
			[b, { id: "d" }],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses and preserves a pre-populated stack", () => {
		const root = { id: "root" };
		const stack = [root];
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "a" }],
			s => lengths.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([["root", "a"]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const instances = new Set();
		const b = { id: "b", pattern: [{ id: "c" }] };
		const record = s => instances.add(s);
		traverseDestructuringAssignmentProperties([b], record, record, record);
		expect(instances.size).toBe(1);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
