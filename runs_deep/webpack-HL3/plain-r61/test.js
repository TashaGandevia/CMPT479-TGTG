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

	it("calls onLeftNode for leaf properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("does not throw when no callbacks are provided", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("traverses nested patterns with a growing stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const leafStacks = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			leafStacks.push(stack.slice());
		});
		expect(leafStacks).toEqual([[a, b, c]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enter and exit in depth-first order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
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

	it("handles sibling properties with the stack popped between them", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const a = { id: "a", pattern: [x] };
		const b = { id: "b", pattern: [y] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([
			["a", "x"],
			["b", "y"]
		]);
	});

	it("leaves the provided stack empty after traversal", () => {
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }],
			() => {},
			() => {},
			() => {},
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses a provided initial stack as a prefix", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		let seen;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				seen = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([root, a]);
		expect(stack).toEqual([root]);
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

	it("treats a property with an empty pattern array as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});

	it("passes the same stack array instance to callbacks", () => {
		const stacks = new Set();
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
	});
});
