const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([])).toBeUndefined();
	});

	it("does nothing for an empty property list", () => {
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

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = leaf("inner");
		const outer = node("outer", [inner]);
		const seen = [];
		traverseDestructuringAssignmentProperties([outer], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[outer, inner]]);
	});

	it("treats an empty pattern array as a pattern (truthy)", () => {
		const outer = node("outer", []);
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft, enter);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
	});

	it("calls enter, leaf, and exit in the correct order", () => {
		const c = leaf("c");
		const b = node("b", [c]);
		const d = leaf("d");
		const a = node("a", [b, d]);
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"enter:a.d",
			"leaf:a.d",
			"exit:a.d",
			"exit:a"
		]);
	});

	it("works with only enterNode", () => {
		const a = node("a", [leaf("b")]);
		const ids = [];
		traverseDestructuringAssignmentProperties([a], undefined, stack =>
			ids.push(stack.map(p => p.id).join("."))
		);
		expect(ids).toEqual(["a", "a.b"]);
	});

	it("works with only exitNode", () => {
		const a = node("a", [leaf("b")]);
		const ids = [];
		traverseDestructuringAssignmentProperties([a], undefined, undefined, stack =>
			ids.push(stack.map(p => p.id).join("."))
		);
		expect(ids).toEqual(["a.b", "a"]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const a = node("a", [leaf("b")]);
		const stacks = new Set();
		const collect = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties([a], collect, collect, collect);
		expect(stacks.size).toBe(1);
	});

	it("leaves the stack empty after traversal when a custom stack is given", () => {
		const stack = [];
		const a = node("a", [node("b", [leaf("c")]), leaf("d")]);
		traverseDestructuringAssignmentProperties([a, leaf("e")], null, null, null, stack);
		expect(stack).toEqual([]);
	});

	it("uses a provided initial stack as a prefix", () => {
		const base = leaf("base");
		const stack = [base];
		const a = leaf("a");
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.slice()),
			null,
			null,
			stack
		);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("handles sibling traversal order", () => {
		const props = [leaf("x"), leaf("y"), leaf("z")];
		const ids = [];
		traverseDestructuringAssignmentProperties(props, stack =>
			ids.push(stack[stack.length - 1].id)
		);
		expect(ids).toEqual(["x", "y", "z"]);
	});

	it("handles an array-like iterable of properties", () => {
		const a = leaf("a");
		const b = leaf("b");
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([a, b]), onLeft);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});
});
