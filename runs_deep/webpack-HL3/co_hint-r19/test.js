const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
	const branch = (id, pattern) => ({ id, pattern });

	it("returns undefined and handles an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		const result = traverseDestructuringAssignmentProperties(
			new Set(),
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
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => seen.push(stack.map(p => p.id)),
			undefined,
			undefined
		);
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("recurses into patterns and builds nested stacks", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = branch("b", [c, d]);
		const e = leaf("e");
		const a = branch("a", [b]);
		const seen = [];
		traverseDestructuringAssignmentProperties([a, e], stack =>
			seen.push(stack.map(p => p.id).join("."))
		);
		expect(seen).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const c = leaf("c");
		const b = branch("b", [c]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([b], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain(c);
		expect(onLeft.mock.calls[0][0]).not.toBeUndefined();
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const c = leaf("c");
		const b = branch("b", [c]);
		const d = leaf("d");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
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

	it("works when callbacks are omitted", () => {
		const b = branch("b", [leaf("c")]);
		expect(() =>
			traverseDestructuringAssignmentProperties([b, leaf("d")])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				[b],
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("uses the same stack array and leaves it empty afterwards", () => {
		const stack = [];
		const stacks = new Set();
		const b = branch("b", [leaf("c")]);
		traverseDestructuringAssignmentProperties(
			[b],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
		const root = leaf("root");
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("x")],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "x"]]);
		expect(stack).toEqual([root]);
	});

	it("treats a property with an empty pattern array as a branch", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[branch("a", [])],
			onLeft,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});

	it("passes the property objects themselves in the stack", () => {
		const c = leaf("c");
		const b = branch("b", [c]);
		let captured;
		traverseDestructuringAssignmentProperties([b], stack => {
			captured = [...stack];
		});
		expect(captured[0]).toBe(b);
		expect(captured[1]).toBe(c);
	});
});
