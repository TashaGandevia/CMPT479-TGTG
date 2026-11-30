const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined and handles an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		const result = traverseDestructuringAssignmentProperties(
			new Set(),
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
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("works without any callbacks", () => {
		const a = node("a", [leaf("x")]);
		expect(() =>
			traverseDestructuringAssignmentProperties([a, leaf("b")])
		).not.toThrow();
	});

	it("recurses into nested patterns, building the stack", () => {
		const c = leaf("c");
		const b = node("b", [c]);
		const a = node("a", [b]);
		const seen = [];
		const onLeft = jest.fn(stack => seen.push(stack.map(p => p.id)));
		traverseDestructuringAssignmentProperties([a], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(seen).toEqual([["a", "b", "c"]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = leaf("inner");
		const outer = node("outer", [inner]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0][1]).toBe(inner);
	});

	it("calls enter and exit in depth-first order", () => {
		const events = [];
		const tree = [node("a", [leaf("b"), node("c", [leaf("d")])]), leaf("e")];
		traverseDestructuringAssignmentProperties(
			tree,
			stack => events.push(`leaf:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join(".")}`)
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

	it("enter is called before onLeftNode, exit after", () => {
		const order = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			() => order.push("left"),
			() => order.push("enter"),
			() => order.push("exit")
		);
		expect(order).toEqual(["enter", "left", "exit"]);
	});

	it("enter and exit work without onLeftNode", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a"), node("b", [leaf("c")])],
			undefined,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(3);
		expect(exit).toHaveBeenCalledTimes(3);
	});

	it("passes the same stack array to all callbacks and empties it at the end", () => {
		const stacks = new Set();
		const collect = stack => stacks.add(stack);
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			collect,
			collect,
			collect,
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
		const base = leaf("base");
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

	it("accepts any iterable such as a Set", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set([leaf("a"), leaf("b")]),
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});

	it("treats a property with an empty pattern array as a non-leaf", () => {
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
});
