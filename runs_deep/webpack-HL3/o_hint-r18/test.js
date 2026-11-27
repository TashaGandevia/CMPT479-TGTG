const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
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
		traverseDestructuringAssignmentProperties([a, b], (stack) => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				nested("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("traverses nested patterns and tracks the stack", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const d = leaf("d");
		const a = nested("a", [b, d]);
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			(stack) => events.push(["leaf", stack.map((p) => p.id).join(".")]),
			(stack) => events.push(["enter", stack.map((p) => p.id).join(".")]),
			(stack) => events.push(["exit", stack.map((p) => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "a"],
			["enter", "a.b"],
			["enter", "a.b.c"],
			["leaf", "a.b.c"],
			["exit", "a.b.c"],
			["exit", "a.b"],
			["enter", "a.d"],
			["leaf", "a.d"],
			["exit", "a.d"],
			["exit", "a"]
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map((p) => p.id)).toEqual(["a", "b"]);
	});

	it("calls enter/exit for a pattern property even with empty pattern (treated as pattern)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[nested("a", [])],
			onLeft,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});

	it("uses the same stack array and empties it afterwards", () => {
		const stacks = new Set();
		const collect = (s) => stacks.add(s);
		const props = [nested("a", [leaf("b")]), leaf("c")];
		traverseDestructuringAssignmentProperties(props, collect, collect, collect);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided initial stack and preserves its existing elements", () => {
		const base = { id: "base" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			(s) => seen.push(s.map((p) => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("calls enter before leaf and exit after leaf", () => {
		const order = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			() => order.push("leaf"),
			() => order.push("enter"),
			() => order.push("exit")
		);
		expect(order).toEqual(["enter", "leaf", "exit"]);
	});

	it("works with only exitNode provided", () => {
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a"), nested("b", [leaf("c")])],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(3);
	});
});
