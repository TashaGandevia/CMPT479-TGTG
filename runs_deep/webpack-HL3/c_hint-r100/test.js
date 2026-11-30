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

	it("recurses into nested patterns and does not call onLeftNode for non-leaf nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const leaves = [];
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => leaves.push([...stack]),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual([[a, b, c]]);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"exit:a"
		]);
	});

	it("handles siblings at multiple levels", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const z = { id: "z" };
		const a = { id: "a", pattern: [x, y] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, z], stack =>
			leaves.push(stack.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a.x", "a.y", "z"]);
	});

	it("restores the stack to empty after traversal when using default stack", () => {
		const stacks = [];
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties([a], undefined, stack => {
			stacks.push(stack);
		});
		// same stack array is shared and mutated
		expect(stacks[0]).toBe(stacks[1]);
		expect(stacks[0]).toHaveLength(0);
	});

	it("uses a provided stack and leaves it as it was", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		let seen;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				seen = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([base, a]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with only onLeftNode missing", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a" }],
			undefined,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
