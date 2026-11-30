const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const nested = (id, pattern) => ({ id, pattern });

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

	it("calls onLeftNode for each leaf property with stack containing it", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("works without any callbacks", () => {
		const props = [nested("x", [leaf("y")]), leaf("z")];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("traverses nested patterns and tracks the stack path", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = nested("b", [c, d]);
		const e = leaf("e");
		const a = nested("a", [b]);
		const events = [];
		const ids = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[a, e],
			stack => events.push(`leaf:${ids(stack)}`),
			stack => events.push(`enter:${ids(stack)}`),
			stack => events.push(`exit:${ids(stack)}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"enter:a.b.d",
			"leaf:a.b.d",
			"exit:a.b.d",
			"exit:a.b",
			"exit:a",
			"enter:e",
			"leaf:e",
			"exit:e"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = leaf("inner");
		const outer = nested("outer", [inner]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain(inner);
	});

	it("treats a property with empty-array pattern as nested (not a leaf)", () => {
		const p = nested("p", []);
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([p], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("empties the stack after traversal and uses the same stack object", () => {
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		const props = [nested("a", [leaf("b")]), leaf("c")];
		const customStack = [];
		traverseDestructuringAssignmentProperties(
			props,
			record,
			record,
			record,
			customStack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(customStack)).toBe(true);
		expect(customStack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
		const base = leaf("base");
		const a = leaf("a");
		const stack = [base];
		let snapshot;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				snapshot = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(snapshot).toEqual([base, a]);
		expect(stack).toEqual([base]);
	});

	it("calls enter before leaf and exit after leaf", () => {
		const order = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			() => order.push("left"),
			() => order.push("enter"),
			() => order.push("exit")
		);
		expect(order).toEqual(["enter", "left", "exit"]);
	});

	it("only enter and exit callbacks are invoked when onLeftNode is missing", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a"), nested("b", [leaf("c")])],
			undefined,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(3);
		expect(exit).toHaveBeenCalledTimes(3);
	});

	it("propagates errors thrown by callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([leaf("a")], () => {
				throw new Error("boom");
			})
		).toThrow("boom");
	});
});
