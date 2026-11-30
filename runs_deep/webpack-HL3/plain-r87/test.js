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

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("recurses into nested patterns and builds the stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: new Set([c]) };
		const a = { id: "a", pattern: new Set([b]) };
		const d = { id: "d" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, d], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([["a", "b", "c"], ["d"]]);
	});

	it("calls enterNode and exitNode in the proper order, for non-leaf nodes too", () => {
		const b = { id: "b" };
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
			"leaf:a.b",
			"exit:a.b",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0][1]).toBe(b);
	});

	it("works without any callbacks", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() =>
			traverseDestructuringAssignmentProperties([a])
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a" };
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("passes the same stack array and leaves it empty afterwards", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stacks = new Set();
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

	it("preserves existing entries of a provided stack", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		let captured;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				captured = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(captured).toEqual([root, a]);
		expect(stack).toEqual([root]);
	});

	it("treats a property with an empty pattern as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
