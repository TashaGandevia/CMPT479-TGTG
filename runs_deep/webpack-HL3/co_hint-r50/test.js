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

	it("calls onLeftNode for each leaf property with stack containing it", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("does not call onLeftNode for properties with a pattern, only for nested leaves", () => {
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b"), node("c", [leaf("d")])]), leaf("e")],
			stack => {
				seen.push(stack.map(p => p.id).join("."));
			}
		);
		expect(seen).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("calls enterNode and exitNode in the correct order for nested properties", () => {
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

	it("passes the same stack array to all callbacks and leaves it empty afterwards", () => {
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
		const base = { id: "base" };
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

	it("works with only enterNode", () => {
		const enter = jest.fn();
		const a = leaf("a");
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(1);
	});

	it("works with only exitNode", () => {
		const ids = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a"), leaf("b")],
			undefined,
			undefined,
			stack => ids.push(stack[stack.length - 1].id)
		);
		expect(ids).toEqual(["a", "b"]);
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

	it("handles deep nesting", () => {
		let depth = 0;
		let maxDepth = 0;
		const deep = node("1", [node("2", [node("3", [leaf("4")])])]);
		traverseDestructuringAssignmentProperties(
			[deep],
			undefined,
			stack => {
				depth = stack.length;
				maxDepth = Math.max(maxDepth, depth);
			}
		);
		expect(maxDepth).toBe(4);
	});
});
