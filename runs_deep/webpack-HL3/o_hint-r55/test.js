const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
	const node = (id, pattern) => ({ id, pattern });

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

	it("calls onLeftNode for each leaf property with stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", [c, d]);
		const a = node("a", [b]);
		const e = leaf("e");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			seen.push(stack.map(p => p.id).join("."));
		});
		expect(seen).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("does not call onLeftNode for nodes with patterns", () => {
		const onLeft = jest.fn();
		const a = node("a", [leaf("b")]);
		traverseDestructuringAssignmentProperties([a], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(p => p.id)).toEqual(["a", "b"]);
	});

	it("calls enter, leaf and exit in correct order", () => {
		const events = [];
		const a = node("a", [leaf("b"), leaf("c")]);
		traverseDestructuringAssignmentProperties(
			[a],
			s => events.push("leaf:" + s.map(p => p.id).join("")),
			s => events.push("enter:" + s.map(p => p.id).join("")),
			s => events.push("exit:" + s.map(p => p.id).join(""))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:ab",
			"leaf:ab",
			"exit:ab",
			"enter:ac",
			"leaf:ac",
			"exit:ac",
			"exit:a"
		]);
	});

	it("works without any callbacks", () => {
		const a = node("a", [leaf("b")]);
		expect(() =>
			traverseDestructuringAssignmentProperties([a])
		).not.toThrow();
	});

	it("works with only enterNode", () => {
		const enter = jest.fn();
		const a = node("a", [leaf("b")]);
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const exit = jest.fn();
		const a = node("a", [leaf("b")]);
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and restores a provided stack", () => {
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

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		const a = node("a", [node("b", [leaf("c")])]);
		traverseDestructuringAssignmentProperties(
			[a],
			jest.fn(),
			jest.fn(),
			jest.fn(),
			stack
		);
		expect(stack).toEqual([]);
	});

	it("passes the same stack array to all callbacks", () => {
		const stacks = new Set();
		const a = node("a", [leaf("b")]);
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(stacks.size).toBe(1);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [])],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
