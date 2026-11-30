const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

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

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties(
				[leaf("a"), node("b", [leaf("c")])]
			)
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const events = [];
		const a = leaf("a");
		const b = leaf("b");
		traverseDestructuringAssignmentProperties([a, b], (stack) =>
			events.push(stack.map((p) => p.id))
		);
		expect(events).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns in order with enter/leaf/exit events", () => {
		const events = [];
		const props = [
			node("a", [leaf("b"), node("c", [leaf("d")])]),
			leaf("e")
		];
		const ids = (stack) => stack.map((p) => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			props,
			(stack) => events.push("leaf:" + ids(stack)),
			(stack) => events.push("enter:" + ids(stack)),
			(stack) => events.push("exit:" + ids(stack))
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
		expect(onLeft.mock.calls[0][0][1].id).toBe("b");
	});

	it("passes the same stack array instance to all callbacks and empties it at the end", () => {
		const stacks = new Set();
		const collect = (s) => stacks.add(s);
		const userStack = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			collect,
			collect,
			collect,
			userStack
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toBe(userStack);
		expect(userStack).toEqual([]);
	});

	it("uses a provided initial stack as a prefix", () => {
		const base = { id: "root" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			(stack) => seen.push(stack.map((p) => p.id)),
			undefined,
			undefined,
			[base]
		);
		expect(seen).toEqual([["root", "a"]]);
	});

	it("stack contains the actual property objects", () => {
		const inner = leaf("b");
		const outer = node("a", [inner]);
		let captured;
		traverseDestructuringAssignmentProperties([outer], (stack) => {
			captured = [...stack];
		});
		expect(captured[0]).toBe(outer);
		expect(captured[1]).toBe(inner);
	});

	it("treats an empty pattern array as a pattern (no leaf call)", () => {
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
			[leaf("a"), leaf("b")],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a"), leaf("b")],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});
});
