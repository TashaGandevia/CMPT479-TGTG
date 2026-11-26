const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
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

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("works with no callbacks provided", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([{ id: "a" }, { pattern: [{}] }])
		).not.toThrow();
	});

	it("traverses nested patterns in order, with enter/leaf/exit", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const events = [];
		const snap = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push("leaf:" + snap(stack)),
			stack => events.push("enter:" + snap(stack)),
			stack => events.push("exit:" + snap(stack))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"enter:a.d",
			"leaf:a.d",
			"exit:a.d",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain(inner);
	});

	it("passes the same stack array instance to all callbacks and leaves it empty", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		const props = [{ pattern: [{}] }, {}];
		traverseDestructuringAssignmentProperties(props, record, record, record);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack as a prefix and restores it", () => {
		const base = { id: "base" };
		const stack = [base];
		const p = { id: "p" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[p],
			s => seen.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[base, p]]);
		expect(stack).toEqual([base]);
	});

	it("treats an empty pattern array as a pattern (no leaf call)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ pattern: [] }],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with only enterNode and exitNode", () => {
		const events = [];
		traverseDestructuringAssignmentProperties(
			[{ id: 1 }],
			undefined,
			s => events.push("enter" + s.length),
			s => events.push("exit" + s.length)
		);
		expect(events).toEqual(["enter1", "exit1"]);
	});
});
