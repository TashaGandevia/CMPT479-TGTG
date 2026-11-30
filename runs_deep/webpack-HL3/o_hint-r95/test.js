const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const nested = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(
			traverseDestructuringAssignmentProperties([leaf("a")])
		).toBeUndefined();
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
				nested("a", [leaf("b")]),
				leaf("c")
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const seen = [];
		const a = leaf("a");
		const b = leaf("b");
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("does not call onLeftNode for properties with a pattern, only for nested leaves", () => {
		const seen = [];
		const props = [
			nested("a", [leaf("b"), nested("c", [leaf("d")])]),
			leaf("e")
		];
		traverseDestructuringAssignmentProperties(props, stack => {
			seen.push(stack.map(p => p.id).join("."));
		});
		expect(seen).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("calls enterNode and exitNode in proper order", () => {
		const events = [];
		const props = [nested("a", [leaf("b")]), leaf("c")];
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
			"exit:a",
			"enter:c",
			"leaf:c",
			"exit:c"
		]);
	});

	it("exitNode is called with the property still on top of the stack", () => {
		const tops = [];
		const a = leaf("a");
		traverseDestructuringAssignmentProperties([a], undefined, undefined, stack => {
			tops.push(stack[stack.length - 1]);
		});
		expect(tops).toEqual([a]);
		expect(tops[0]).toBe(a);
	});

	it("uses the provided stack and leaves it as it was afterwards", () => {
		const initial = { id: "root" };
		const stack = [initial];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			s => {
				expect(s).toBe(stack);
				seen.push(s.map(p => p.id));
			},
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a", "b"]]);
		expect(stack).toEqual([initial]);
	});

	it("only enterNode provided: called for each node including nested", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b"), leaf("c")])],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(3);
	});

	it("only exitNode provided: exits children before parents", () => {
		const order = [];
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			undefined,
			undefined,
			stack => order.push(stack[stack.length - 1].id)
		);
		expect(order).toEqual(["b", "a"]);
	});

	it("treats a property with an empty array pattern as a non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[nested("a", [])],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("stack is empty after traversal with default stack", () => {
		let captured;
		traverseDestructuringAssignmentProperties([leaf("a")], stack => {
			captured = stack;
		});
		expect(captured).toEqual([]);
	});
});
