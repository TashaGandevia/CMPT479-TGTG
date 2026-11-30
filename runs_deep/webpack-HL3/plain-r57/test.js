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

	it("calls onLeftNode for flat properties with stack of one", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const calls = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			calls.push(stack.slice());
		});
		expect(calls).toEqual([[a], [b]]);
	});

	it("works with a Set of properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const calls = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), stack => {
			calls.push(stack.map(p => p.id));
		});
		expect(calls).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and only calls onLeftNode on leaves", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: new Set([c, d]) };
		const a = { id: "a", pattern: new Set([b]) };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([["a", "b", "c"], ["a", "b", "d"], ["e"]]);
	});

	it("calls enterNode and exitNode in correct order", () => {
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

	it("does not call onLeftNode for properties with pattern", () => {
		const onLeft = jest.fn();
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([outer, inner]);
	});

	it("handles missing optional callbacks", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		expect(() =>
			traverseDestructuringAssignmentProperties([outer, { id: "x" }])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				[outer],
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only enterNode", () => {
		const a = { id: "a" };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(1);
	});

	it("works with only exitNode", () => {
		const a = { id: "a" };
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], null, null, exit);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("uses the same stack array and leaves it empty afterwards", () => {
		const stacks = new Set();
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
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

	it("treats a property with empty pattern as non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		const a = { id: "a", pattern: [] };
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
