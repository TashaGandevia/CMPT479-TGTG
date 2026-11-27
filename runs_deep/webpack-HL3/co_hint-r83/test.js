const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([], jest.fn())).toBe(
			undefined
		);
	});

	it("does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("works with no callbacks at all", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([leaf("a"), node("b", [leaf("c")])])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf with the stack path", () => {
		const a = leaf("a");
		const b = leaf("b");
		const paths = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			paths.push(stack.map(p => p.id));
		});
		expect(paths).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and reports full paths for leaves", () => {
		const props = [
			node("a", [leaf("b"), node("c", [leaf("d")])]),
			leaf("e")
		];
		const paths = [];
		traverseDestructuringAssignmentProperties(props, stack => {
			paths.push(stack.map(p => p.id).join("."));
		});
		expect(paths).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enter and exit in depth-first order", () => {
		const events = [];
		const props = [node("a", [leaf("b")]), leaf("c")];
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

	it("works with enter/exit only (onLeftNode undefined)", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a"), node("b", [leaf("c")])],
			undefined,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(3);
		expect(exit).toHaveBeenCalledTimes(3);
	});

	it("passes the same stack array instance to all callbacks and empties it at the end", () => {
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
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

	it("pops the stack after each sibling", () => {
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a"), leaf("b"), leaf("c")],
			stack => lengths.push(stack.length)
		);
		expect(lengths).toEqual([1, 1, 1]);
	});

	it("passes property objects themselves in the stack", () => {
		const inner = leaf("inner");
		const outer = node("outer", [inner]);
		let captured;
		traverseDestructuringAssignmentProperties([outer], stack => {
			captured = [...stack];
		});
		expect(captured[0]).toBe(outer);
		expect(captured[1]).toBe(inner);
	});

	it("treats an empty pattern array as a pattern (truthy) so onLeftNode is not called", () => {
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
});
