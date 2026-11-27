const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const nested = (id, pattern) => ({ id, pattern });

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
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				nested("b", new Set([leaf("c")]))
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf with the stack", () => {
		const events = [];
		const a = leaf("a");
		const b = leaf("b");
		traverseDestructuringAssignmentProperties([a, b], stack => {
			events.push(stack.map(s => s.id));
		});
		expect(events).toEqual([["a"], ["b"]]);
	});

	it("calls enter, leaf and exit in order", () => {
		const events = [];
		const props = [leaf("a"), leaf("b")];
		traverseDestructuringAssignmentProperties(
			props,
			stack => events.push("left:" + stack.map(s => s.id).join(".")),
			stack => events.push("enter:" + stack.map(s => s.id).join(".")),
			stack => events.push("exit:" + stack.map(s => s.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"left:a",
			"exit:a",
			"enter:b",
			"left:b",
			"exit:b"
		]);
	});

	it("recurses into patterns and does not call onLeftNode for nodes with patterns", () => {
		const events = [];
		const props = [
			nested("a", [leaf("b"), nested("c", [leaf("d")])]),
			leaf("e")
		];
		traverseDestructuringAssignmentProperties(
			props,
			stack => events.push("left:" + stack.map(s => s.id).join(".")),
			stack => events.push("enter:" + stack.map(s => s.id).join(".")),
			stack => events.push("exit:" + stack.map(s => s.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"left:a.b",
			"exit:a.b",
			"enter:a.c",
			"enter:a.c.d",
			"left:a.c.d",
			"exit:a.c.d",
			"exit:a.c",
			"exit:a",
			"enter:e",
			"left:e",
			"exit:e"
		]);
	});

	it("supports iterables such as Set for properties and patterns", () => {
		const left = jest.fn();
		const inner = leaf("x");
		const outer = nested("y", new Set([inner]));
		traverseDestructuringAssignmentProperties(new Set([outer]), stack =>
			left(stack.slice())
		);
		expect(left).toHaveBeenCalledTimes(1);
		expect(left.mock.calls[0][0]).toEqual([outer, inner]);
		expect(left.mock.calls[0][0][0]).toBe(outer);
		expect(left.mock.calls[0][0][1]).toBe(inner);
	});

	it("passes the same stack array to all callbacks and empties it at the end", () => {
		const stacks = new Set();
		const cb = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			cb,
			cb,
			cb
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack as a prefix and restores it", () => {
		const prefix = { id: "root" };
		const stack = [prefix];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([prefix]);
	});

	it("works with only enterNode or only exitNode", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		const props = [nested("a", [leaf("b")])];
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

	it("treats a property with an empty pattern as non-leaf", () => {
		const left = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[nested("a", [])],
			left,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(left).not.toHaveBeenCalled();
	});

	it("treats a property with falsy pattern as leaf", () => {
		const left = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: undefined }, { id: "b", pattern: null }],
			left
		);
		expect(left).toHaveBeenCalledTimes(2);
	});
});
