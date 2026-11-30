const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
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

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("works when no callbacks are provided", () => {
		const a = nested("a", [leaf("b")]);
		expect(() =>
			traverseDestructuringAssignmentProperties([a])
		).not.toThrow();
	});

	it("traverses nested patterns and builds the stack", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const a = nested("a", [b, leaf("d")]);
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, leaf("e")], stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.d", "e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		const a = nested("a", [leaf("b")]);
		traverseDestructuringAssignmentProperties([a], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls.length).toBe(1);
	});

	it("calls enter, leaf and exit in the right order", () => {
		const events = [];
		const a = nested("a", [leaf("b"), nested("c", [leaf("d")])]);
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push(`leaf:${stack.map(p => p.id).join("")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join("")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join("")}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:ab",
			"leaf:ab",
			"exit:ab",
			"enter:ac",
			"enter:acd",
			"leaf:acd",
			"exit:acd",
			"exit:ac",
			"exit:a"
		]);
	});

	it("passes the same stack array to all callbacks and leaves it empty afterwards", () => {
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and restores it", () => {
		const initial = leaf("root");
		const stack = [initial];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([initial]);
	});

	it("exposes the actual property objects in the stack", () => {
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

	it("still pops stack and calls exit for leaves without onLeftNode", () => {
		const exit = jest.fn();
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a"), leaf("b")],
			undefined,
			undefined,
			exit,
			stack
		);
		expect(exit).toHaveBeenCalledTimes(2);
		expect(stack).toEqual([]);
	});
});
