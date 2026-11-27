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

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and maintains the stack", () => {
		const props = [
			node("a", [leaf("b"), node("c", [leaf("d")])]),
			leaf("e")
		];
		const leaves = [];
		traverseDestructuringAssignmentProperties(props, stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("calls enter/exit in the correct order", () => {
		const props = [node("a", [leaf("b")]), leaf("c")];
		const events = [];
		const ids = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			props,
			stack => events.push(`leaf:${ids(stack)}`),
			stack => events.push(`enter:${ids(stack)}`),
			stack => events.push(`exit:${ids(stack)}`)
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

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0][1].id).toBe("b");
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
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

	it("uses the provided stack and leaves it restored afterwards", () => {
		const base = leaf("base");
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "a", "b"]]);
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

	it("leaves the stack empty after traversal", () => {
		let captured;
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			s => {
				captured = s;
			}
		);
		expect(captured).toEqual([]);
	});
});
