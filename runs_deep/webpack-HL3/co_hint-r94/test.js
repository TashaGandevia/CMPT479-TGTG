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

	it("does not throw when no callbacks are given", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const seen = [];
		const a = leaf("a");
		const b = leaf("b");
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const seen = [];
		const props = [
			node("a", [leaf("b"), node("c", [leaf("d")])]),
			leaf("e")
		];
		traverseDestructuringAssignmentProperties(props, stack => {
			seen.push(stack.map(p => p.id).join("."));
		});
		expect(seen).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const events = [];
		const props = [node("a", [leaf("b")]), leaf("c")];
		traverseDestructuringAssignmentProperties(
			props,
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

	it("works with only enterNode provided", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode provided", () => {
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			stack => exited.push(stack.map(p => p.id).join("."))
		);
		expect(exited).toEqual(["a.b", "a"]);
	});

	it("empties the stack after traversal and uses the provided stack", () => {
		const stack = [];
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			s => lengths.push(s.length),
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([2]);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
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

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = new Set();
		const collect = s => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			collect,
			collect,
			collect
		);
		expect(stacks.size).toBe(1);
	});

	it("passes the actual property objects in the stack", () => {
		const b = leaf("b");
		const a = node("a", [b]);
		let captured;
		traverseDestructuringAssignmentProperties([a], stack => {
			captured = stack.slice();
		});
		expect(captured[0]).toBe(a);
		expect(captured[1]).toBe(b);
	});
});
