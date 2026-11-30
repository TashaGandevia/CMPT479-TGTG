const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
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
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and tracks the stack path", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", [c, d]);
		const a = leaf("a");
		const seen = [];
		traverseDestructuringAssignmentProperties([b, a], stack => {
			seen.push(stack.map(p => p.id).join("."));
		});
		expect(seen).toEqual(["b.c", "b.d", "a"]);
	});

	it("calls enter, leaf and exit in the right order", () => {
		const c = leaf("c");
		const b = node("b", [c]);
		const a = leaf("a");
		const events = [];
		const name = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[b, a],
			stack => events.push(`left:${name(stack)}`),
			stack => events.push(`enter:${name(stack)}`),
			stack => events.push(`exit:${name(stack)}`)
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"left:b.c",
			"exit:b.c",
			"exit:b",
			"enter:a",
			"left:a",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("b", [])],
			onLeft
		);
		expect(onLeft).not.toHaveBeenCalled();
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
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and restores a provided stack", () => {
		const base = leaf("base");
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("leaves the stack empty after traversal and passes the same stack object", () => {
		const stacks = new Set();
		const enter = s => stacks.add(s);
		const props = [node("a", [node("b", [leaf("c")])]), leaf("d")];
		let last;
		traverseDestructuringAssignmentProperties(
			props,
			s => {
				last = s;
			},
			enter
		);
		expect(stacks.size).toBe(1);
		expect(last.length).toBe(0);
	});

	it("handles deeply nested patterns", () => {
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [node("b", [node("c", [leaf("d")])])])],
			s => depths.push(s.length)
		);
		expect(depths).toEqual([4]);
	});
});
