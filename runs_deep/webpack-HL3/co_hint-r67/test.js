const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
	const node = (id, pattern) => ({ id, pattern });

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

	it("does not throw when all callbacks are omitted", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", new Set([leaf("c")]))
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

	it("traverses nested patterns and tracks the stack", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", [c, d]);
		const a = node("a", [b]);
		const e = leaf("e");
		const events = [];
		const snap = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[a, e],
			stack => events.push(`leaf ${snap(stack)}`),
			stack => events.push(`enter ${snap(stack)}`),
			stack => events.push(`exit ${snap(stack)}`)
		);
		expect(events).toEqual([
			"enter a",
			"enter a.b",
			"enter a.b.c",
			"leaf a.b.c",
			"exit a.b.c",
			"enter a.b.d",
			"leaf a.b.d",
			"exit a.b.d",
			"exit a.b",
			"exit a",
			"enter e",
			"leaf e",
			"exit e"
		]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(p => p.id)).toEqual(["a", "b"]);
	});

	it("passes the same stack array to all callbacks and empties it at the end", () => {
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

	it("uses a provided stack and preserves existing entries", () => {
		const base = leaf("base");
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

	it("works with only enterNode or only exitNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a"), node("b", [leaf("c")])],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(3);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a"), node("b", [leaf("c")])],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(3);
	});

	it("treats a property with an empty array pattern as a non-leaf", () => {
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

	it("handles exit being called before the property is popped", () => {
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			stack => lengths.push(stack.length)
		);
		expect(lengths).toEqual([2, 1]);
	});
});
