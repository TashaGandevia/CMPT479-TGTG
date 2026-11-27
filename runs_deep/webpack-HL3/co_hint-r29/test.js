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

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const events = [];
		const a = leaf("a");
		const b = leaf("b");
		traverseDestructuringAssignmentProperties([a, b], stack => {
			events.push(stack.map(p => p.id));
		});
		expect(events).toEqual([["a"], ["b"]]);
	});

	it("calls enter, leaf and exit callbacks in order for flat properties", () => {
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

	it("recurses into nested patterns and does not call onLeftNode for non-leaf nodes", () => {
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
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array to every callback and empties it at the end", () => {
		const stacks = new Set();
		const cb = s => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			cb,
			cb,
			cb
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack as a prefix and restores it", () => {
		const root = leaf("root");
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([root]);
	});

	it("stack contains the actual property objects", () => {
		const inner = leaf("b");
		const outer = node("a", [inner]);
		let captured;
		traverseDestructuringAssignmentProperties([outer], s => {
			captured = [...s];
		});
		expect(captured[0]).toBe(outer);
		expect(captured[1]).toBe(inner);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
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

	it("pops the stack even though callbacks mutate nothing (exit sees full stack)", () => {
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [node("b", [leaf("c")])])],
			undefined,
			undefined,
			s => lengths.push(s.length)
		);
		expect(lengths).toEqual([3, 2, 1]);
	});
});
