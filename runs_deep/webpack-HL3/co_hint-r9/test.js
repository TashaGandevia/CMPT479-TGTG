const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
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
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("works without any callbacks", () => {
		const props = [node("a", [leaf("b")]), leaf("c")];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("traverses nested patterns in depth-first order", () => {
		const props = new Set([
			node("a", new Set([leaf("b"), node("c", new Set([leaf("d")]))])),
			leaf("e")
		]);
		const events = [];
		traverseDestructuringAssignmentProperties(
			props,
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

	it("does not call onLeftNode for properties that have a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(p => p.id)).toEqual(["a", "b"]);
	});

	it("leaves the stack empty after traversal when a stack is supplied", () => {
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries of a provided stack", () => {
		const base = { id: "base" };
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

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = new Set();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
	});

	it("only calls the provided callbacks", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([leaf("a"), leaf("b")], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("treats a property with an empty pattern as non-leaf", () => {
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
