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

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("recurses into nested patterns and builds the stack", () => {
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

	it("calls enter and exit in the correct order, and onLeftNode only for leaves", () => {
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
			"exit:b",
		]);
	});

	it("does not call onLeftNode for properties with patterns", () => {
		const onLeft = jest.fn();
		const p = { pattern: [] };
		traverseDestructuringAssignmentProperties([p], onLeft);
		expect(onLeft).not.toHaveBeenCalled();
	});

	it("works without any callbacks", () => {
		const p = { pattern: [{}] };
		expect(() => traverseDestructuringAssignmentProperties([p])).not.toThrow();
	});

	it("works with only some callbacks", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ pattern: [{}] }],
			undefined,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("leaves the stack empty afterwards and uses the provided stack", () => {
		const stack = [];
		const a = { pattern: [{}] };
		traverseDestructuringAssignmentProperties([a], undefined, undefined, undefined, stack);
		expect(stack).toEqual([]);

		const base = { id: "base" };
		const stack2 = [base];
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			s => lengths.push(s.slice()),
			undefined,
			undefined,
			stack2
		);
		expect(lengths[0].map(p => p.id)).toEqual(["base", "x"]);
		expect(stack2).toEqual([base]);
	});

	it("passes the same stack instance to all callbacks", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[{ pattern: [{}] }, {}],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
	});

	it("works with Set iterables as properties and patterns", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: new Set([leaf]) };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([parent]), stack =>
			onLeft(stack.map(p => p.id))
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft).toHaveBeenCalledWith(["parent", "leaf"]);
	});
});
