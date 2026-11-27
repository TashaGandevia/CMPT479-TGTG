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

	it("calls onLeftNode for each leaf property", () => {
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
				nested("x", [leaf("y")]),
				leaf("z")
			])
		).not.toThrow();
	});

	it("traverses nested patterns with the stack of ancestors", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const a = nested("a", [b]);
		const d = leaf("d");
		const leafStacks = [];
		traverseDestructuringAssignmentProperties([a, d], (stack) => {
			leafStacks.push(stack.map((p) => p.id));
		});
		expect(leafStacks).toEqual([["a", "b", "c"], ["d"]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = leaf("inner");
		const outer = nested("outer", [inner]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain(inner);
	});

	it("calls enter and exit in depth-first order", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const d = leaf("d");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			(stack) => events.push("leaf:" + stack.map((p) => p.id).join(".")),
			(stack) => events.push("enter:" + stack.map((p) => p.id).join(".")),
			(stack) => events.push("exit:" + stack.map((p) => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("calls enter and exit even without onLeftNode", () => {
		const a = leaf("a");
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter, exit);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("passes the same stack array to all callbacks and empties it afterward", () => {
		const a = nested("a", [leaf("b")]);
		const stacks = new Set();
		const record = (stack) => stacks.add(stack);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack as a prefix and restores it", () => {
		const prefix = { id: "root" };
		const stack = [prefix];
		const a = leaf("a");
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			(s) => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[prefix, a]]);
		expect(stack).toEqual([prefix]);
	});

	it("treats a property with an empty pattern array as a non-leaf", () => {
		const a = nested("a", []);
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
