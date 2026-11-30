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

	it("does not throw when no callbacks are provided", () => {
		const props = [node("a", [leaf("b")]), leaf("c")];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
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

	it("traverses nested patterns and builds stack path", () => {
		const props = [node("a", [node("b", [leaf("c")]), leaf("d")]), leaf("e")];
		const leaves = [];
		traverseDestructuringAssignmentProperties(props, stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.d", "e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(p => p.id)).toEqual(["a", "b"]);
	});

	it("calls enter, leaf, exit in the right order", () => {
		const events = [];
		const props = [node("a", [leaf("b")]), leaf("c")];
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

	it("works with only enterNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const ids = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			stack => ids.push(stack[stack.length - 1].id)
		);
		expect(ids).toEqual(["b", "a"]);
	});

	it("uses and empties a provided stack", () => {
		const stack = [];
		let sameRef = true;
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			s => {
				if (s !== stack) sameRef = false;
			},
			undefined,
			undefined,
			stack
		);
		expect(sameRef).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves existing items at the bottom of a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const paths = [];
		traverseDestructuringAssignmentProperties(
			[leaf("x")],
			s => paths.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(paths).toEqual([["base", "x"]]);
		expect(stack).toEqual([base]);
	});

	it("passes the actual property objects in the stack", () => {
		const inner = leaf("b");
		const outer = node("a", [inner]);
		let captured;
		traverseDestructuringAssignmentProperties([outer], s => {
			captured = s.slice();
		});
		expect(captured[0]).toBe(outer);
		expect(captured[1]).toBe(inner);
	});

	it("treats a property with empty pattern array as a pattern (truthy)", () => {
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

	it("works with a Set as properties (iterable)", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set([leaf("a"), leaf("b")]),
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});
});
