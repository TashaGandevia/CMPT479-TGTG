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

	it("calls onLeftNode for each leaf property with stack containing it", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], (stack) => {
			seen.push(stack.map((p) => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack", () => {
		const c = leaf("c");
		const d = leaf("d");
		const e = leaf("e");
		const props = [node("a", [node("b", [c, d])]), e];
		const leaves = [];
		traverseDestructuringAssignmentProperties(props, (stack) => {
			leaves.push(stack.map((p) => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("calls enter, leaf and exit in the right order", () => {
		const props = [node("a", [leaf("b")]), leaf("c")];
		const events = [];
		traverseDestructuringAssignmentProperties(
			props,
			(stack) => events.push("leaf:" + stack.map((p) => p.id).join(".")),
			(stack) => events.push("enter:" + stack.map((p) => p.id).join(".")),
			(stack) => events.push("exit:" + stack.map((p) => p.id).join("."))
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
	});

	it("works when callbacks are omitted", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				node("a", [leaf("b")]),
				leaf("c")
			])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				[leaf("a")],
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and empties a provided stack", () => {
		const stack = [];
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			(s) => {
				expect(s).toBe(stack);
				lengths.push(s.length);
			},
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([2]);
		expect(stack).toEqual([]);
	});

	it("preserves existing items in a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("x")],
			(s) => seen.push(s.map((p) => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "x"]]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with an empty pattern array as a non-leaf", () => {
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

	it("passes the same property objects in the stack", () => {
		const b = leaf("b");
		const a = node("a", [b]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([a], (stack) =>
			onLeft(stack.slice())
		);
		const call = onLeft.mock.calls[0][0];
		expect(call[0]).toBe(a);
		expect(call[1]).toBe(b);
	});
});
