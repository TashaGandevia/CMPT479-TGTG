const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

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

	it("does not throw when no callbacks are given", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([leaf("a"), node("b", [leaf("c")])])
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

	it("traverses nested patterns and builds stack paths", () => {
		const props = [
			node("a", [leaf("b"), node("c", [leaf("d")])]),
			leaf("e")
		];
		const paths = [];
		traverseDestructuringAssignmentProperties(props, stack => {
			paths.push(stack.map(p => p.id).join("."));
		});
		expect(paths).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enter, leaf, and exit in the right order", () => {
		const events = [];
		const props = [node("a", [leaf("b")]), leaf("c")];
		traverseDestructuringAssignmentProperties(
			props,
			stack => events.push("leaf:" + stack[stack.length - 1].id),
			stack => events.push("enter:" + stack[stack.length - 1].id),
			stack => events.push("exit:" + stack[stack.length - 1].id)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:b",
			"leaf:b",
			"exit:b",
			"exit:a",
			"enter:c",
			"leaf:c",
			"exit:c"
		]);
	});

	it("works with only enterNode", () => {
		const entered = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			stack => entered.push(stack.length)
		);
		expect(entered).toEqual([1, 2]);
	});

	it("works with only exitNode", () => {
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			stack => exited.push(stack.length)
		);
		expect(exited).toEqual([2, 1]);
	});

	it("passes the same stack array instance and leaves it empty afterwards", () => {
		const stacks = new Set();
		const external = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			external
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(external)).toBe(true);
		expect(external).toEqual([]);
	});

	it("preserves the existing contents of a provided stack", () => {
		const base = { id: "root" };
		const stack = [base];
		const paths = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			s => paths.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(paths).toEqual([["root", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("passes actual property objects in the stack", () => {
		const inner = leaf("b");
		const outer = node("a", [inner]);
		let captured;
		traverseDestructuringAssignmentProperties([outer], s => {
			captured = s.slice();
		});
		expect(captured[0]).toBe(outer);
		expect(captured[1]).toBe(inner);
	});

	it("treats a property with an empty pattern array as a pattern (not a leaf)", () => {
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

	it("handles Set-like iterables of properties", () => {
		const paths = [];
		traverseDestructuringAssignmentProperties(
			new Set([leaf("a"), node("b", new Set([leaf("c")]))]),
			s => paths.push(s.map(p => p.id).join("."))
		);
		expect(paths).toEqual(["a", "b.c"]);
	});
});
