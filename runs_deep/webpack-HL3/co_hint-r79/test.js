const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined and does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		const result = traverseDestructuringAssignmentProperties(
			new Set(),
			onLeft,
			enter,
			exit
		);
		expect(result).toBeUndefined();
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("works with no callbacks provided", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties(
				new Set([leaf("a"), node("b", new Set([leaf("c")]))])
			)
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf with the stack containing the leaf", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("calls enter, leaf, and exit in correct order for flat properties", () => {
		const a = leaf("a");
		const b = leaf("b");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			s => events.push(["left", s.map(p => p.id)]),
			s => events.push(["enter", s.map(p => p.id)]),
			s => events.push(["exit", s.map(p => p.id)])
		);
		expect(events).toEqual([
			["enter", ["a"]],
			["left", ["a"]],
			["exit", ["a"]],
			["enter", ["b"]],
			["left", ["b"]],
			["exit", ["b"]]
		]);
	});

	it("recurses into nested patterns and does not call onLeftNode for nodes with patterns", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", new Set([c, d]));
		const a = node("a", new Set([b]));
		const e = leaf("e");
		const events = [];
		traverseDestructuringAssignmentProperties(
			new Set([a, e]),
			s => events.push(["left", s.map(p => p.id).join(".")]),
			s => events.push(["enter", s.map(p => p.id).join(".")]),
			s => events.push(["exit", s.map(p => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "a"],
			["enter", "a.b"],
			["enter", "a.b.c"],
			["left", "a.b.c"],
			["exit", "a.b.c"],
			["enter", "a.b.d"],
			["left", "a.b.d"],
			["exit", "a.b.d"],
			["exit", "a.b"],
			["exit", "a"],
			["enter", "e"],
			["left", "e"],
			["exit", "e"]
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
		const order = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			s => order.push(s.map(p => p.id).join("."))
		);
		expect(order).toEqual(["a.b", "a"]);
	});

	it("uses and empties a provided stack, leaving it as it was", () => {
		const base = leaf("base");
		const stack = [base];
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			s => depths.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(depths).toEqual([["base", "a", "b"]]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array instance to every callback", () => {
		const stacks = new Set();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("treats a property with an empty pattern as non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", new Set())],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
