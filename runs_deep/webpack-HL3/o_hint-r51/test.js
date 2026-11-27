const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
	const node = (id, pattern) => ({ id, pattern });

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

	it("calls onLeftNode for each leaf property", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([node("a", [leaf("b")])])
		).not.toThrow();
	});

	it("traverses nested patterns with stack containing the path", () => {
		const tree = [node("a", [node("b", [leaf("c")]), leaf("d")]), leaf("e")];
		const leaves = [];
		traverseDestructuringAssignmentProperties(tree, stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.d", "e"]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enter and exit in depth-first order", () => {
		const tree = [node("a", [leaf("b"), leaf("c")]), leaf("d")];
		const events = [];
		traverseDestructuringAssignmentProperties(
			tree,
			stack => events.push("leaf:" + stack[stack.length - 1].id),
			stack => events.push("enter:" + stack[stack.length - 1].id),
			stack => events.push("exit:" + stack[stack.length - 1].id)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:b",
			"leaf:b",
			"exit:b",
			"enter:c",
			"leaf:c",
			"exit:c",
			"exit:a",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("passes the same stack array to every callback and empties it at the end", () => {
		const stacks = new Set();
		const collect = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			collect,
			collect,
			collect
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves its existing entries", () => {
		const base = leaf("base");
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("x")],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "x"]]);
		expect(stack).toEqual([base]);
	});

	it("enter and exit work without onLeftNode", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("treats an empty pattern array as a pattern (truthy) and not a leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [])],
			onLeft,
			enter
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
	});

	it("treats a property with falsy pattern as a leaf", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: undefined }, { id: "b", pattern: null }],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});

	it("exits the stack with the correct depth", () => {
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [node("b", [leaf("c")])])],
			undefined,
			stack => depths.push(["enter", stack.length]),
			stack => depths.push(["exit", stack.length])
		);
		expect(depths).toEqual([
			["enter", 1],
			["enter", 2],
			["enter", 3],
			["exit", 3],
			["exit", 2],
			["exit", 1]
		]);
	});
});
