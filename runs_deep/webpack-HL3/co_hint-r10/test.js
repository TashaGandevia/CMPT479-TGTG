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

	it("does not call onLeftNode for properties with a pattern, only their leaves", () => {
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b"), node("c", [leaf("d")])])],
			stack => seen.push(stack.map(p => p.id))
		);
		expect(seen).toEqual([
			["a", "b"],
			["a", "c", "d"]
		]);
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const events = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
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
			stack => enter(stack.map(p => p.id))
		);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(enter).toHaveBeenNthCalledWith(1, ["a"]);
		expect(enter).toHaveBeenNthCalledWith(2, ["a", "b"]);
	});

	it("works with only exitNode", () => {
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			stack => exit(stack.map(p => p.id))
		);
		expect(exit).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenNthCalledWith(1, ["a", "b"]);
		expect(exit).toHaveBeenNthCalledWith(2, ["a"]);
	});

	it("passes the same stack array instance to all callbacks and empties it at the end", () => {
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing entries", () => {
		const base = leaf("base");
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

	it("passes the actual property objects in the stack", () => {
		const inner = leaf("inner");
		const outer = node("outer", [inner]);
		let captured;
		traverseDestructuringAssignmentProperties([outer], stack => {
			captured = stack.slice();
		});
		expect(captured[0]).toBe(outer);
		expect(captured[1]).toBe(inner);
	});

	it("treats a property with an empty pattern array as a pattern (truthy), not a leaf", () => {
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

	it("handles deeply nested patterns", () => {
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [node("b", [node("c", [leaf("d")])])])],
			stack => depths.push(stack.length)
		);
		expect(depths).toEqual([4]);
	});

	it("handles iterables as properties", () => {
		const seen = [];
		traverseDestructuringAssignmentProperties(
			new Set([leaf("a"), leaf("b")]),
			stack => seen.push(stack.map(p => p.id))
		);
		expect(seen).toEqual([["a"], ["b"]]);
	});
});
