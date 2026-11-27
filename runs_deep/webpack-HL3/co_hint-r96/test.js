const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined and handles empty properties without calling callbacks", () => {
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

	it("calls onLeftNode for each leaf property with a stack containing it", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", [c, d]);
		const e = leaf("e");
		const a = node("a", [b]);
		const seen = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			seen.push(stack.map(p => p.id).join("."));
		});
		expect(seen).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const inner = leaf("inner");
		const outer = node("outer", [inner]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain(inner);
	});

	it("calls enterNode and exitNode in correct order for all nodes", () => {
		const c = leaf("c");
		const b = node("b", [c]);
		const a = node("a", [b]);
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push("leaf:" + stack.map(p => p.id).join("")),
			stack => events.push("enter:" + stack.map(p => p.id).join("")),
			stack => events.push("exit:" + stack.map(p => p.id).join(""))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:ab",
			"enter:abc",
			"leaf:abc",
			"exit:abc",
			"exit:ab",
			"exit:a"
		]);
	});

	it("works when only some callbacks are provided", () => {
		const a = node("a", [leaf("b")]);
		const enter = jest.fn();
		expect(() =>
			traverseDestructuringAssignmentProperties([a], undefined, enter)
		).not.toThrow();
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		expect(() =>
			traverseDestructuringAssignmentProperties([a], undefined, undefined, exit)
		).not.toThrow();
		expect(exit).toHaveBeenCalledTimes(2);

		expect(() => traverseDestructuringAssignmentProperties([a])).not.toThrow();
	});

	it("uses the provided stack and leaves it restored afterwards", () => {
		const base = leaf("base");
		const stack = [base];
		const a = node("a", [leaf("b")]);
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "a", "b"]]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const a = node("a", [leaf("b")]);
		const stacks = new Set();
		const collect = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([a], collect, collect, collect);
		expect(stacks.size).toBe(1);
	});

	it("empties the default stack after traversal", () => {
		const a = node("a", [leaf("b")]);
		let captured;
		traverseDestructuringAssignmentProperties([a], s => {
			captured = s;
		});
		expect(captured).toEqual([]);
	});

	it("treats a property with an empty pattern array as a pattern node (truthy)", () => {
		const a = node("a", []);
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
	});
});
