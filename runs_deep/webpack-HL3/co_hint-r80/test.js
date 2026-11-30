const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
	const branch = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([], jest.fn())).toBe(
			undefined
		);
	});

	it("does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("does not throw when no callbacks are provided", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				branch("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("calls enter and exit for leaves, in order", () => {
		const a = leaf("a");
		const b = leaf("b");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => events.push(["left", stack.map(p => p.id)]),
			stack => events.push(["enter", stack.map(p => p.id)]),
			stack => events.push(["exit", stack.map(p => p.id)])
		);
		expect(events).toEqual([
			["enter", ["a"]],
			["left", ["a"]],
			["exit", ["a"]],
			["enter", ["b"]],
			["left", ["b"]],
			["exit", ["b"]]
		]);
	});

	it("recurses into nested patterns and does not call onLeftNode for branches", () => {
		const events = [];
		const props = [
			branch("a", [leaf("b"), branch("c", [leaf("d")])]),
			leaf("e")
		];
		traverseDestructuringAssignmentProperties(
			props,
			stack => events.push(["left", stack.map(p => p.id).join(".")]),
			stack => events.push(["enter", stack.map(p => p.id).join(".")]),
			stack => events.push(["exit", stack.map(p => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "a"],
			["enter", "a.b"],
			["left", "a.b"],
			["exit", "a.b"],
			["enter", "a.c"],
			["enter", "a.c.d"],
			["left", "a.c.d"],
			["exit", "a.c.d"],
			["exit", "a.c"],
			["exit", "a"],
			["enter", "e"],
			["left", "e"],
			["exit", "e"]
		]);
	});

	it("shares and empties the same stack array", () => {
		const stacks = new Set();
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[branch("a", [leaf("b")])],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("keeps existing entries in a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with an empty pattern array as a branch", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[branch("a", [])],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with only exitNode provided", () => {
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[branch("a", [leaf("b")])],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});
});
