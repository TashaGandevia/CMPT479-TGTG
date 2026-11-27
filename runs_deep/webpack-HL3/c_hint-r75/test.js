const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties array", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("does not throw when no callbacks are provided", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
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

	it("calls enterNode and exitNode for each property in order", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => events.push(["leaf", stack[stack.length - 1].id]),
			stack => events.push(["enter", stack[stack.length - 1].id]),
			stack => events.push(["exit", stack[stack.length - 1].id])
		);
		expect(events).toEqual([
			["enter", "a"],
			["leaf", "a"],
			["exit", "a"],
			["enter", "b"],
			["leaf", "b"],
			["exit", "b"]
		]);
	});

	it("recurses into nested patterns and does not call onLeftNode for non-leaf properties", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const leaves = [];
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => leaves.push(stack.map(p => p.id)),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual([["a", "b", "c"]]);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"exit:a"
		]);
	});

	it("handles siblings after nested patterns with the stack properly popped", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const a = { id: "a", pattern: [x, y] };
		const z = { id: "z" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, z], stack =>
			leaves.push(stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a.x", "a.y", "z"]);
	});

	it("uses the provided stack and leaves it empty afterwards", () => {
		const stack = [];
		const a = { id: "a", pattern: [{ id: "b" }] };
		let lengths = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				lengths.push(s.length);
				expect(s).toBe(stack);
			},
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([2]);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries of a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("treats an empty-array pattern as truthy (no onLeftNode call)", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});
});
