const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([], jest.fn())).toBe(
			undefined
		);
	});

	it("does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("works with no callbacks at all", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([leaf("a"), node("b", [leaf("c")])])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("recurses into patterns and does not call onLeftNode for non-leaf nodes", () => {
		const c = leaf("c");
		const b = node("b", [c]);
		const a = leaf("a");
		const seen = [];
		traverseDestructuringAssignmentProperties([b, a], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["b", "c"], ["a"]]);
	});

	it("calls enterNode and exitNode in the proper order", () => {
		const tree = [node("a", [leaf("b"), node("c", [leaf("d")])]), leaf("e")];
		const events = [];
		traverseDestructuringAssignmentProperties(
			tree,
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"leaf:a.b",
			"exit:a.b",
			"enter:a.c",
			"enter:a.c.d",
			"leaf:a.c.d",
			"exit:a.c.d",
			"exit:a.c",
			"exit:a",
			"enter:e",
			"leaf:e",
			"exit:e"
		]);
	});

	it("passes the same stack array to all callbacks and leaves it empty afterwards", () => {
		const stacks = new Set();
		const collect = s => stacks.add(s);
		const userStack = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			collect,
			collect,
			collect,
			userStack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(userStack)).toBe(true);
		expect(userStack).toEqual([]);
	});

	it("uses a provided initial stack as a prefix", () => {
		const root = leaf("root");
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("x")],
			stack => seen.push(stack.map(p => p.id)),
			undefined,
			undefined,
			[root]
		);
		expect(seen).toEqual([["root", "x"]]);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [])],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with only enterNode or only exitNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(1);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("exposes the property object itself at the top of the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const parent = node("p", [a, b]);
		const tops = [];
		traverseDestructuringAssignmentProperties([parent], stack =>
			tops.push(stack[stack.length - 1])
		);
		expect(tops[0]).toBe(a);
		expect(tops[1]).toBe(b);
	});
});
