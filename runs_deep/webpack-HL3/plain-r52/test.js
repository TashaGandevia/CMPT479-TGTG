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
		traverseDestructuringAssignmentProperties(new Set([a, b]), stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and tracks the stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: new Set([c]) };
		const a = { id: "a", pattern: new Set([b]) };
		const d = { id: "d" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			new Set([a, d]),
			stack => events.push(["leaf", stack.map(p => p.id).join(".")]),
			stack => events.push(["enter", stack.map(p => p.id).join(".")]),
			stack => events.push(["exit", stack.map(p => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "a"],
			["enter", "a.b"],
			["enter", "a.b.c"],
			["leaf", "a.b.c"],
			["exit", "a.b.c"],
			["exit", "a.b"],
			["exit", "a"],
			["enter", "d"],
			["leaf", "d"],
			["exit", "d"]
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: new Set([leaf]) };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([parent]), onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([parent, leaf]);
	});

	it("works when callbacks are omitted", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: new Set([leaf]) };
		expect(() =>
			traverseDestructuringAssignmentProperties(new Set([parent]))
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				new Set([parent]),
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const leaf = { id: "leaf" };
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set([leaf]),
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(1);
		traverseDestructuringAssignmentProperties(
			new Set([leaf]),
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("uses and restores a provided stack", () => {
		const existing = { id: "existing" };
		const leaf = { id: "leaf" };
		const stack = [existing];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			new Set([leaf]),
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[existing, leaf]]);
		expect(stack).toEqual([existing]);
	});

	it("leaves the stack empty after traversal", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: new Set([leaf]) };
		const stack = [];
		traverseDestructuringAssignmentProperties(
			new Set([parent]),
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toHaveLength(0);
	});

	it("passes the same stack array to callbacks", () => {
		const leaf = { id: "leaf" };
		const arrays = [];
		const record = s => arrays.push(s);
		traverseDestructuringAssignmentProperties(
			new Set([leaf]),
			record,
			record,
			record
		);
		expect(arrays).toHaveLength(3);
		expect(arrays[0]).toBe(arrays[1]);
		expect(arrays[1]).toBe(arrays[2]);
	});

	it("works with arrays as properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([a, b], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});
});
