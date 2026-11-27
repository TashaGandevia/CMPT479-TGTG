const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([])).toBeUndefined();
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
				node("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("does not call onLeftNode for properties with a pattern, but for nested leaves", () => {
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b"), node("c", [leaf("d")])]), leaf("e")],
			stack => seen.push(stack.map(p => p.id).join("."))
		);
		expect(seen).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("calls enterNode and exitNode in the right order", () => {
		const events = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"leaf:a.b",
			"exit:a.b",
			"exit:a",
			"enter:c",
			"leaf:c",
			"exit:c"
		]);
	});

	it("calls enterNode and exitNode for pattern nodes even without onLeftNode", () => {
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

	it("passes the same stack array and leaves it empty afterwards", () => {
		const stacks = new Set();
		const external = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			stack => stacks.add(stack),
			stack => stacks.add(stack),
			stack => stacks.add(stack),
			external
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(external)).toBe(true);
		expect(external).toEqual([]);
	});

	it("uses a provided initial stack as prefix", () => {
		const prefix = { id: "root" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			stack => seen.push(stack.map(p => p.id)),
			undefined,
			undefined,
			[prefix]
		);
		expect(seen).toEqual([["root", "a"]]);
	});

	it("stack contains the actual property objects", () => {
		const inner = leaf("b");
		const outer = node("a", [inner]);
		let captured;
		traverseDestructuringAssignmentProperties([outer], stack => {
			captured = stack.slice();
		});
		expect(captured[0]).toBe(outer);
		expect(captured[1]).toBe(inner);
	});

	it("treats an empty pattern array as a pattern (truthy) and not a leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
