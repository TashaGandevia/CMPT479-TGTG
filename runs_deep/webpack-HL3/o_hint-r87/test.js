const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("returns undefined and does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		const result = traverseDestructuringAssignmentProperties(
			[],
			onLeft,
			enter,
			exit
		);
		expect(result).toBeUndefined();
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const leaf1 = { id: "leaf1" };
		const leaf2 = { id: "leaf2" };
		const inner = { id: "inner", pattern: [leaf1, leaf2] };
		const outer = { id: "outer", pattern: [inner] };
		const top = { id: "top" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([outer, top], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([
			["outer", "inner", "leaf1"],
			["outer", "inner", "leaf2"],
			["top"]
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enter and exit in depth-first order", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const sibling = { id: "sibling" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[parent, sibling],
			stack => events.push("left:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:parent",
			"enter:parent.leaf",
			"left:parent.leaf",
			"exit:parent.leaf",
			"exit:parent",
			"enter:sibling",
			"left:sibling",
			"exit:sibling"
		]);
	});

	it("works when callbacks are omitted", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		expect(() =>
			traverseDestructuringAssignmentProperties([parent])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				[parent],
				undefined,
				undefined,
				undefined
			)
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

	it("uses and restores a provided stack", () => {
		const existing = { id: "existing" };
		const stack = [existing];
		const a = { id: "a" };
		const paths = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => paths.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(paths).toEqual([["existing", "a"]]);
		expect(stack).toEqual([existing]);
	});

	it("leaves the default stack empty after traversal (same stack instance passed)", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const stacks = new Set();
		let lastLength;
		traverseDestructuringAssignmentProperties(
			[parent],
			s => {
				stacks.add(s);
				lastLength = s.length;
			},
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
		expect(lastLength).toBe(2);
		const [only] = [...stacks];
		expect(only).toHaveLength(0);
	});

	it("treats an empty pattern array as a pattern (truthy) and not a leaf", () => {
		const prop = { id: "p", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([prop], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
