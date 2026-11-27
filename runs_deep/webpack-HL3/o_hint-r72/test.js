const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = name => ({ id: name });
	const nested = (name, pattern) => ({ id: name, pattern });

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

	it("calls onLeftNode for each leaf property", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("works when no callbacks are provided", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				nested("a", [leaf("b")]),
				leaf("c")
			])
		).not.toThrow();
	});

	it("traverses nested patterns with the stack of ancestors", () => {
		const props = [
			nested("a", [leaf("b"), nested("c", [leaf("d")])]),
			leaf("e")
		];
		const leaves = [];
		traverseDestructuringAssignmentProperties(props, stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(p => p.id)).toEqual(["a", "b"]);
	});

	it("calls enter and exit in the right order", () => {
		const events = [];
		const props = [nested("a", [leaf("b")]), leaf("c")];
		traverseDestructuringAssignmentProperties(
			props,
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

	it("passes the same stack array to all callbacks, empty at the end", () => {
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		const props = [nested("a", [leaf("b")])];
		traverseDestructuringAssignmentProperties(props, record, record, record);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing entries", () => {
		const base = { id: "base" };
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

	it("pops the stack correctly between siblings", () => {
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b"), leaf("c")]), leaf("d")],
			undefined,
			stack => depths.push(stack.length)
		);
		expect(depths).toEqual([1, 2, 2, 1]);
	});

	it("passes the actual property objects in the stack", () => {
		const inner = leaf("b");
		const outer = nested("a", [inner]);
		let captured;
		traverseDestructuringAssignmentProperties([outer], stack => {
			captured = [...stack];
		});
		expect(captured[0]).toBe(outer);
		expect(captured[1]).toBe(inner);
	});

	it("works with only exitNode", () => {
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});
});
