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

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with stack containing the property", () => {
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
		traverseDestructuringAssignmentProperties(
			[leaf("a"), leaf("b")],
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

	it("traverses nested patterns and does not call onLeftNode for pattern nodes", () => {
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

	it("passes the same stack array and empties it afterwards", () => {
		const stacks = new Set();
		const onLeft = jest.fn(s => stacks.add(s));
		const enter = jest.fn(s => stacks.add(s));
		const exit = jest.fn(s => stacks.add(s));
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft,
			enter,
			exit
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing contents", () => {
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

	it("passes the actual property objects in the stack", () => {
		const inner = leaf("b");
		const outer = node("a", [inner]);
		let captured;
		traverseDestructuringAssignmentProperties([outer], s => {
			captured = [...s];
		});
		expect(captured[0]).toBe(outer);
		expect(captured[1]).toBe(inner);
	});

	it("treats a property with an empty pattern array as a pattern (not a leaf)", () => {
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

	it("works with only enterNode or only exitNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(1);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with a Set as properties (iterable)", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set([leaf("a"), leaf("b")]),
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});
});
