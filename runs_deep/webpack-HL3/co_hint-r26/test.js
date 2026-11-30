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

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf with the stack path", () => {
		const paths = [];
		const props = [leaf("a"), node("b", [leaf("c"), node("d", [leaf("e")])])];
		traverseDestructuringAssignmentProperties(props, (stack) => {
			paths.push(stack.map((p) => p.id));
		});
		expect(paths).toEqual([["a"], ["b", "c"], ["b", "d", "e"]]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enterNode and exitNode in correct order for all nodes", () => {
		const events = [];
		const props = [node("a", [leaf("b"), leaf("c")]), leaf("d")];
		traverseDestructuringAssignmentProperties(
			props,
			(stack) => events.push(`leaf:${stack.map((p) => p.id).join(".")}`),
			(stack) => events.push(`enter:${stack.map((p) => p.id).join(".")}`),
			(stack) => events.push(`exit:${stack.map((p) => p.id).join(".")}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"leaf:a.b",
			"exit:a.b",
			"enter:a.c",
			"leaf:a.c",
			"exit:a.c",
			"exit:a",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("passes the same stack array and it is empty after traversal", () => {
		const stacks = new Set();
		const props = [node("a", [leaf("b")]), leaf("c")];
		const stack = [];
		traverseDestructuringAssignmentProperties(
			props,
			(s) => stacks.add(s),
			(s) => stacks.add(s),
			(s) => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("respects an initial stack passed in", () => {
		const base = leaf("root");
		const stack = [base];
		const paths = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			(s) => paths.push(s.map((p) => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(paths).toEqual([["root", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("works with only enterNode or only exitNode", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		const props = [leaf("a"), leaf("b")];
		traverseDestructuringAssignmentProperties(props, undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("treats a property with an empty pattern array as a non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [])],
			onLeft,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});
});
