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
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and tracks the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const events = [];
		const snap = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => events.push(`leaf:${snap(stack)}`),
			stack => events.push(`enter:${snap(stack)}`),
			stack => events.push(`exit:${snap(stack)}`)
		);
		expect(events).toEqual([
			"enter:a",
			"leaf:a",
			"exit:a",
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"enter:b.d",
			"leaf:b.d",
			"exit:b.d",
			"exit:b"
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

	it("leaves the stack empty after traversal and uses the provided stack", () => {
		const p = { id: "p", pattern: [{ id: "q" }] };
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[p],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("preserves existing elements of a provided stack", () => {
		const base = { id: "base" };
		const p = { id: "p" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[p],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[base, p]]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const p = { id: "p" };
		const instances = [];
		traverseDestructuringAssignmentProperties(
			[p],
			s => instances.push(s),
			s => instances.push(s),
			s => instances.push(s)
		);
		expect(instances).toHaveLength(3);
		expect(instances[0]).toBe(instances[1]);
		expect(instances[1]).toBe(instances[2]);
	});
});
