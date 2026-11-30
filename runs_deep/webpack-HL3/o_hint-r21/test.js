const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const nested = (id, pattern) => ({ id, pattern });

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

	it("does not throw when all callbacks are missing", () => {
		const props = [leaf("a"), nested("b", [leaf("c")])];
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
		traverseDestructuringAssignmentProperties([a, b], (stack) => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("passes the same stack array on every call", () => {
		const stacks = new Set();
		const props = [leaf("a"), nested("b", [leaf("c")])];
		traverseDestructuringAssignmentProperties(
			props,
			(s) => stacks.add(s),
			(s) => stacks.add(s),
			(s) => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const seen = [];
		traverseDestructuringAssignmentProperties([b], (stack) => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[b, c]]);
	});

	it("calls enter, leaf, exit in order with correct stacks", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = nested("b", [c, d]);
		const e = leaf("e");
		const events = [];
		const ids = (stack) => stack.map((p) => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[b, e],
			(s) => events.push(`leaf:${ids(s)}`),
			(s) => events.push(`enter:${ids(s)}`),
			(s) => events.push(`exit:${ids(s)}`)
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"enter:b.d",
			"leaf:b.d",
			"exit:b.d",
			"exit:b",
			"enter:e",
			"leaf:e",
			"exit:e"
		]);
	});

	it("works with only enterNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			undefined,
			undefined,
			(s) => depths.push(s.length)
		);
		expect(depths).toEqual([2, 1]);
	});

	it("handles deeply nested patterns", () => {
		const z = leaf("z");
		const props = [nested("a", [nested("b", [nested("c", [z])])])];
		let leafStack;
		let maxDepth = 0;
		traverseDestructuringAssignmentProperties(
			props,
			(s) => {
				leafStack = s.map((p) => p.id);
			},
			(s) => {
				maxDepth = Math.max(maxDepth, s.length);
			}
		);
		expect(leafStack).toEqual(["a", "b", "c", "z"]);
		expect(maxDepth).toBe(4);
	});

	it("empties the stack after traversal when using a supplied stack", () => {
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")]), leaf("c")],
			jest.fn(),
			jest.fn(),
			jest.fn(),
			stack
		);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries of a supplied stack", () => {
		const base = leaf("base");
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			(s) => seen.push(s.map((p) => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with an empty pattern array as nested (not a leaf)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[nested("a", [])],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("treats a property with a falsy pattern as a leaf", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: undefined }, { id: "b", pattern: null }],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});
});
