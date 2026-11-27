const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined and handles empty properties", () => {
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

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(s => s.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", [c, d]);
		const e = leaf("e");
		const a = node("a", [b, e]);
		const seen = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			seen.push(stack.map(s => s.id).join("."));
		});
		expect(seen).toEqual(["a.b.c", "a.b.d", "a.e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const b = leaf("b");
		const a = node("a", [b]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0][1]).toBe(b);
	});

	it("calls enterNode and exitNode in correct order", () => {
		const c = leaf("c");
		const b = node("b", [c]);
		const d = leaf("d");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push("leaf:" + stack.map(s => s.id).join(".")),
			stack => events.push("enter:" + stack.map(s => s.id).join(".")),
			stack => events.push("exit:" + stack.map(s => s.id).join("."))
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

	it("works when callbacks are omitted or null", () => {
		const a = node("a", [leaf("b")]);
		expect(() =>
			traverseDestructuringAssignmentProperties([a])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([a], null, null, null)
		).not.toThrow();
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
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and restores a provided stack", () => {
		const root = leaf("root");
		const stack = [root];
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			s => depths.push(s.map(x => x.id)),
			undefined,
			undefined,
			stack
		);
		expect(depths).toEqual([["root", "a", "b"]]);
		expect(stack).toEqual([root]);
	});

	it("leaves the stack empty after traversal and passes same stack instance", () => {
		const stacks = new Set();
		const enter = s => stacks.add(s);
		const exit = s => stacks.add(s);
		const onLeft = s => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b"), leaf("c")]), leaf("d")],
			onLeft,
			enter,
			exit
		);
		expect(stacks.size).toBe(1);
		const [s] = [...stacks];
		expect(s).toEqual([]);
	});

	it("treats a property with empty array pattern as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("exposes the stack contents at call time (length)", () => {
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [node("b", [leaf("c")])])],
			s => lengths.push(["leaf", s.length]),
			s => lengths.push(["enter", s.length]),
			s => lengths.push(["exit", s.length])
		);
		expect(lengths).toEqual([
			["enter", 1],
			["enter", 2],
			["enter", 3],
			["leaf", 3],
			["exit", 3],
			["exit", 2],
			["exit", 1]
		]);
	});
});
