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

	it("calls enter, leaf and exit in order for nested patterns", () => {
		const leaf1 = { id: "leaf1" };
		const leaf2 = { id: "leaf2" };
		const mid = { id: "mid", pattern: [leaf1, leaf2] };
		const top = { id: "top", pattern: [mid] };
		const other = { id: "other" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[top, other],
			stack => events.push(["leaf", stack.map(p => p.id)]),
			stack => events.push(["enter", stack.map(p => p.id)]),
			stack => events.push(["exit", stack.map(p => p.id)])
		);
		expect(events).toEqual([
			["enter", ["top"]],
			["enter", ["top", "mid"]],
			["enter", ["top", "mid", "leaf1"]],
			["leaf", ["top", "mid", "leaf1"]],
			["exit", ["top", "mid", "leaf1"]],
			["enter", ["top", "mid", "leaf2"]],
			["leaf", ["top", "mid", "leaf2"]],
			["exit", ["top", "mid", "leaf2"]],
			["exit", ["top", "mid"]],
			["exit", ["top"]],
			["enter", ["other"]],
			["leaf", ["other"]],
			["exit", ["other"]]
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

	it("works when callbacks are omitted", () => {
		const p = { pattern: [{ id: 1 }] };
		expect(() => {
			traverseDestructuringAssignmentProperties([p]);
		}).not.toThrow();
		expect(() => {
			traverseDestructuringAssignmentProperties([p], undefined, undefined, undefined);
		}).not.toThrow();
	});

	it("works with only enter or only exit callbacks", () => {
		const p = { id: "p", pattern: [{ id: "c" }] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([p], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([p], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and restores a provided stack", () => {
		const existing = { id: "existing" };
		const stack = [existing];
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[existing, a]]);
		expect(stack).toEqual([existing]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const a = { pattern: [{ id: "x" }] };
		const stacks = new Set();
		const collect = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([a], collect, collect, collect);
		expect(stacks.size).toBe(1);
	});

	it("leaves the stack empty after traversal", () => {
		let captured;
		traverseDestructuringAssignmentProperties(
			[{ pattern: [{ id: 1 }] }],
			s => {
				captured = s;
			}
		);
		expect(captured).toEqual([]);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const p = { pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([p], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
