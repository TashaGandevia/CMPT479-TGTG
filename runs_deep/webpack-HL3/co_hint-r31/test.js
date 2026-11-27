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

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("does not call onLeftNode for properties with a pattern, but for nested leaves", () => {
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b"), node("c", [leaf("d")])]), leaf("e")],
			stack => seen.push(stack.map(p => p.id).join("."))
		);
		expect(seen).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const events = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			stack => events.push(`leaf:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join(".")}`)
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

	it("enterNode and exitNode are called for pattern nodes even without onLeftNode", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("works with only enterNode", () => {
		const ids = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			stack => ids.push(stack[stack.length - 1].id)
		);
		expect(ids).toEqual(["a", "b"]);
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

	it("passes the same stack array to every callback and leaves it empty at the end", () => {
		const stacks = new Set();
		const custom = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			custom
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(custom)).toBe(true);
		expect(custom).toEqual([]);
	});

	it("uses an existing stack as prefix", () => {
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

	it("stack contains the actual property objects", () => {
		const b = leaf("b");
		const a = node("a", [b]);
		let captured;
		traverseDestructuringAssignmentProperties([a], s => {
			captured = s.slice();
		});
		expect(captured[0]).toBe(a);
		expect(captured[1]).toBe(b);
	});

	it("treats a property with an empty pattern array as a pattern (truthy) and not a leaf", () => {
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

	it("tracks stack depth correctly", () => {
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [node("b", [leaf("c")]), leaf("d")]), leaf("e")],
			s => depths.push(s.length)
		);
		expect(depths).toEqual([3, 2, 1]);
	});
});
