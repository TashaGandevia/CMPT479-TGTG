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
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("calls enter, leaf and exit in the right order", () => {
		const a = { id: "a" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => events.push(["left", s.map(x => x.id)]),
			s => events.push(["enter", s.map(x => x.id)]),
			s => events.push(["exit", s.map(x => x.id)])
		);
		expect(events).toEqual([
			["enter", ["a"]],
			["left", ["a"]],
			["exit", ["a"]]
		]);
	});

	it("recurses into nested patterns and does not call onLeftNode for non-leaf", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, e],
			s => events.push("left:" + s.map(x => x.id).join(".")),
			s => events.push("enter:" + s.map(x => x.id).join(".")),
			s => events.push("exit:" + s.map(x => x.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"left:a.b.c",
			"exit:a.b.c",
			"enter:a.b.d",
			"left:a.b.d",
			"exit:a.b.d",
			"exit:a.b",
			"exit:a",
			"enter:e",
			"left:e",
			"exit:e"
		]);
	});

	it("works with optional callbacks missing", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() => {
			traverseDestructuringAssignmentProperties([a]);
		}).not.toThrow();
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and restores a provided stack", () => {
		const pre = { id: "pre" };
		const stack = [pre];
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[pre, a]]);
		expect(stack).toEqual([pre]);
	});

	it("leaves the stack empty after traversal and shares the same stack object", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stacks = new Set();
		traverseDestructuringAssignmentProperties([a], s => stacks.add(s));
		expect(stacks.size).toBe(1);
		const [stack] = [...stacks];
		expect(stack).toEqual([]);
	});

	it("treats an empty pattern as a non-leaf", () => {
		const a = { id: "a", pattern: new Set() };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		// empty Set is truthy, so no leaf call
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
