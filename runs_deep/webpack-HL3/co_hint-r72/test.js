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

	it("does not throw when no callbacks are provided", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				nested("b", new Set([leaf("c")]))
			])
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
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

	it("does not call onLeftNode for properties that have a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(p => p.id)).toEqual(["a", "b"]);
	});

	it("calls enter, leaf, exit in the correct order", () => {
		const events = [];
		const snap = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")]), leaf("c")],
			stack => events.push(`left:${snap(stack)}`),
			stack => events.push(`enter:${snap(stack)}`),
			stack => events.push(`exit:${snap(stack)}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"left:a.b",
			"exit:a.b",
			"exit:a",
			"enter:c",
			"left:c",
			"exit:c"
		]);
	});

	it("works with enter/exit only (no onLeftNode)", () => {
		const events = [];
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			undefined,
			stack => events.push(`enter:${stack.length}`),
			stack => events.push(`exit:${stack.length}`)
		);
		expect(events).toEqual(["enter:1", "enter:2", "exit:2", "exit:1"]);
	});

	it("uses the same stack array for all callbacks and leaves it empty afterwards", () => {
		const stacks = new Set();
		const cb = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")]), leaf("c")],
			cb,
			cb,
			cb
		);
		expect(stacks.size).toBe(1);
		const [stack] = [...stacks];
		expect(stack).toEqual([]);
	});

	it("uses a provided stack and preserves existing contents", () => {
		const base = leaf("base");
		const stack = [base];
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			s => lengths.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("accepts any iterable for properties and patterns", () => {
		const seen = [];
		traverseDestructuringAssignmentProperties(
			new Set([nested("a", new Set([leaf("b")]))]),
			stack => seen.push(stack.map(p => p.id).join("."))
		);
		expect(seen).toEqual(["a.b"]);
	});

	it("passes property objects themselves in the stack", () => {
		const b = leaf("b");
		const a = nested("a", [b]);
		let captured;
		traverseDestructuringAssignmentProperties([a], stack => {
			captured = [...stack];
		});
		expect(captured[0]).toBe(a);
		expect(captured[1]).toBe(b);
	});

	it("treats an empty pattern array as a pattern (truthy) and not a leaf", () => {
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
});
