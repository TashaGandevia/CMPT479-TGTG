const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(new Set(), onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and maintains the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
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
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([]);
	});

	it("works when callbacks are omitted", () => {
		const a = { pattern: [{}] };
		expect(() =>
			traverseDestructuringAssignmentProperties([a])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([a], undefined, undefined, undefined)
		).not.toThrow();
	});

	it("uses a provided stack and leaves it restored", () => {
		const base = { id: "base" };
		const a = { id: "a" };
		const stack = [base];
		let snapshot;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				snapshot = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(snapshot).toEqual([base, a]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack instance to all callbacks and empties it at the end", () => {
		const a = { pattern: [{}] };
		const stacks = new Set();
		const collect = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([a], collect, collect, collect);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("calls exitNode after onLeftNode and enterNode before", () => {
		const order = [];
		traverseDestructuringAssignmentProperties(
			[{}],
			() => order.push("left"),
			() => order.push("enter"),
			() => order.push("exit")
		);
		expect(order).toEqual(["enter", "left", "exit"]);
	});

	it("treats an empty pattern array as a pattern (no leaf call)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ pattern: [] }],
			onLeft,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});
});
