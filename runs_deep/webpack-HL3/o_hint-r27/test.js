const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const nested = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(
			traverseDestructuringAssignmentProperties([leaf("a")], jest.fn())
		).toBeUndefined();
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

	it("does not throw when no callbacks are given", () => {
		const props = [nested("a", [leaf("b")]), leaf("c")];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], (stack) => {
			seen.push(stack.map((p) => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const props = [
			nested("a", [leaf("b"), nested("c", [leaf("d")])]),
			leaf("e")
		];
		const seen = [];
		traverseDestructuringAssignmentProperties(props, (stack) => {
			seen.push(stack.map((p) => p.id).join("."));
		});
		expect(seen).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			(stack) => onLeft(stack[stack.length - 1].id)
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft).toHaveBeenCalledWith("b");
	});

	it("calls enter and exit in depth-first order", () => {
		const props = [nested("a", [leaf("b")]), leaf("c")];
		const events = [];
		const top = (s) => s[s.length - 1].id;
		traverseDestructuringAssignmentProperties(
			props,
			(s) => events.push(`leaf:${top(s)}`),
			(s) => events.push(`enter:${top(s)}`),
			(s) => events.push(`exit:${top(s)}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:b",
			"leaf:b",
			"exit:b",
			"exit:a",
			"enter:c",
			"leaf:c",
			"exit:c"
		]);
	});

	it("works with enterNode only", () => {
		const entered = [];
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			undefined,
			(s) => entered.push(s.length)
		);
		expect(entered).toEqual([1, 2]);
	});

	it("works with exitNode only", () => {
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			undefined,
			undefined,
			(s) => exited.push(s.map((p) => p.id).join("."))
		);
		expect(exited).toEqual(["a.b", "a"]);
	});

	it("uses the provided stack and leaves it restored afterwards", () => {
		const base = { id: "root" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			(s) => seen.push(s.map((p) => p.id).join(".")),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual(["root.a.b"]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = new Set();
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			(s) => stacks.add(s),
			(s) => stacks.add(s),
			(s) => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
	});

	it("leaves the default stack empty after traversal (observed via final callback)", () => {
		let lastStack;
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			undefined,
			undefined,
			(s) => {
				lastStack = s;
			}
		);
		expect(lastStack).toEqual([]);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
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
});
