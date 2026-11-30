const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([], null)).toBeUndefined();
	});

	it("does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(new Set(), onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("does not throw when no callbacks are supplied", () => {
		const props = [node("a", [leaf("b")]), leaf("c")];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				props,
				undefined,
				undefined,
				undefined
			)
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

	it("traverses nested patterns and tracks the stack", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", [c, d]);
		const a = node("a", [b]);
		const e = leaf("e");
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enter, leaf, exit in the correct order", () => {
		const events = [];
		const props = [node("a", [leaf("b"), leaf("c")]), leaf("d")];
		const path = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			props,
			s => events.push("leaf:" + path(s)),
			s => events.push("enter:" + path(s)),
			s => events.push("exit:" + path(s))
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

	it("passes the top of the stack as the current property", () => {
		const b = leaf("b");
		const a = node("a", [b]);
		const tops = [];
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			s => tops.push(s[s.length - 1]),
			undefined
		);
		expect(tops).toEqual([a, b]);
	});

	it("empties the stack after traversal when a stack is provided", () => {
		const stack = [];
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft,
			undefined,
			undefined,
			stack
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(stack).toEqual([]);
	});

	it("uses and preserves an existing stack prefix", () => {
		const root = { id: "root" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("x")],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "x"]]);
		expect(stack).toEqual([root]);
	});

	it("works with enterNode only and exitNode only", () => {
		const props = [node("a", [leaf("b")])];
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(props, undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("treats a property with an empty array pattern as a pattern node", () => {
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

	it("accepts iterables such as Sets for properties and patterns", () => {
		const seen = [];
		const inner = new Set([leaf("b"), leaf("c")]);
		const props = new Set([{ id: "a", pattern: inner }]);
		traverseDestructuringAssignmentProperties(props, s =>
			seen.push(s.map(p => p.id).join("."))
		);
		expect(seen).toEqual(["a.b", "a.c"]);
	});
});
