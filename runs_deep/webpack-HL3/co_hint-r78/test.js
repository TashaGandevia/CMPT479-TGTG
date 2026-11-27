const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([])).toBeUndefined();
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

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const events = [];
		const a = leaf("a");
		const b = leaf("b");
		traverseDestructuringAssignmentProperties([a, b], stack => {
			events.push(stack.map(p => p.id));
		});
		expect(events).toEqual([["a"], ["b"]]);
	});

	it("calls enter, leaf and exit in order for flat properties", () => {
		const events = [];
		const props = [leaf("a"), leaf("b")];
		traverseDestructuringAssignmentProperties(
			props,
			s => events.push(`left:${s.map(p => p.id).join(".")}`),
			s => events.push(`enter:${s.map(p => p.id).join(".")}`),
			s => events.push(`exit:${s.map(p => p.id).join(".")}`)
		);
		expect(events).toEqual([
			"enter:a",
			"left:a",
			"exit:a",
			"enter:b",
			"left:b",
			"exit:b"
		]);
	});

	it("traverses nested patterns and does not call onLeftNode for nodes with patterns", () => {
		const events = [];
		const props = [node("a", [leaf("b"), node("c", [leaf("d")])]), leaf("e")];
		traverseDestructuringAssignmentProperties(
			props,
			s => events.push(`left:${s.map(p => p.id).join(".")}`),
			s => events.push(`enter:${s.map(p => p.id).join(".")}`),
			s => events.push(`exit:${s.map(p => p.id).join(".")}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"left:a.b",
			"exit:a.b",
			"enter:a.c",
			"enter:a.c.d",
			"left:a.c.d",
			"exit:a.c.d",
			"exit:a.c",
			"exit:a",
			"enter:e",
			"left:e",
			"exit:e"
		]);
	});

	it("passes the same stack array instance to all callbacks and leaves it empty afterwards", () => {
		const stacks = new Set();
		const collect = s => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			collect,
			collect,
			collect
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves its existing contents", () => {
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

	it("pops the stack after each property so siblings do not accumulate", () => {
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a"), leaf("b"), leaf("c")],
			s => depths.push(s.length)
		);
		expect(depths).toEqual([1, 1, 1]);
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
		const order = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			s => order.push(s.map(p => p.id).join("."))
		);
		expect(order).toEqual(["a.b", "a"]);
	});

	it("treats a property with an empty pattern array as having a pattern", () => {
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

	it("passes the actual property objects in the stack", () => {
		const b = leaf("b");
		const a = node("a", [b]);
		let captured;
		traverseDestructuringAssignmentProperties([a], s => {
			captured = [...s];
		});
		expect(captured[0]).toBe(a);
		expect(captured[1]).toBe(b);
	});

	it("accepts any iterable of properties", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set([leaf("a"), leaf("b")]),
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});
});
