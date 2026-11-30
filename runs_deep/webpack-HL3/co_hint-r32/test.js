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
			traverseDestructuringAssignmentProperties([leaf("a"), node("b", [leaf("c")])])
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(s => s.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const tree = [
			node("a", [leaf("b"), node("c", [leaf("d")])]),
			leaf("e")
		];
		const leaves = [];
		traverseDestructuringAssignmentProperties(tree, stack => {
			leaves.push(stack.map(s => s.id).join("."));
		});
		expect(leaves).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(s => s.id)).toEqual(["a", "b"]);
	});

	it("calls enter, leaf, exit in the correct order", () => {
		const events = [];
		const ids = stack => stack.map(s => s.id).join(".");
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			stack => events.push(`left ${ids(stack)}`),
			stack => events.push(`enter ${ids(stack)}`),
			stack => events.push(`exit ${ids(stack)}`)
		);
		expect(events).toEqual([
			"enter a",
			"enter a.b",
			"left a.b",
			"exit a.b",
			"exit a",
			"enter c",
			"left c",
			"exit c"
		]);
	});

	it("pops the stack after each property", () => {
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

	it("uses a provided initial stack as prefix", () => {
		const base = { id: "root" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			s => seen.push(s.map(x => x.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = new Set();
		const add = s => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			add,
			add,
			add
		);
		expect(stacks.size).toBe(1);
	});

	it("works with only enterNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([node("a", [leaf("b")])], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const order = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			stack => order.push(stack.map(s => s.id).join("."))
		);
		expect(order).toEqual(["a.b", "a"]);
	});

	it("treats an empty pattern array as a pattern (no onLeftNode call)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeft,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});
});
