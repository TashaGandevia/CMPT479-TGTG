const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined and does nothing for an empty properties set", () => {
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

	it("calls onLeftNode for each leaf property with stack containing it", () => {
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
		const e = leaf("e");
		const props = [node("a", [node("b", [c, d])]), e];
		const leaves = [];
		traverseDestructuringAssignmentProperties(props, stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("calls enter, leaf and exit in the correct order", () => {
		const props = [node("a", [leaf("b")]), leaf("c")];
		const events = [];
		const path = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			props,
			stack => events.push(`leaf:${path(stack)}`),
			stack => events.push(`enter:${path(stack)}`),
			stack => events.push(`exit:${path(stack)}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"leaf:a.b",
			"exit:a.b",
			"exit:a",
			"enter:c",
			"leaf:c",
			"exit:c"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		const props = [node("a", [leaf("b")])];
		traverseDestructuringAssignmentProperties(props, onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(p => p.id)).toEqual(["a", "b"]);
	});

	it("works when callbacks are omitted", () => {
		const props = [node("a", [leaf("b")]), leaf("c")];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(props, undefined, undefined)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const props = [node("a", [leaf("b")])];
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(props, undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and empties a provided stack", () => {
		const stack = [];
		const lengths = [];
		const props = [node("a", [leaf("b")])];
		traverseDestructuringAssignmentProperties(
			props,
			s => lengths.push(s.length),
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([2]);
		expect(stack).toEqual([]);
	});

	it("preserves pre-existing items in a provided stack", () => {
		const base = leaf("base");
		const stack = [base];
		const paths = [];
		traverseDestructuringAssignmentProperties(
			[leaf("x")],
			s => paths.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(paths).toEqual([["base", "x"]]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = new Set();
		const props = [node("a", [leaf("b")])];
		traverseDestructuringAssignmentProperties(
			props,
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
	});

	it("stack contains the actual property objects", () => {
		const b = leaf("b");
		const a = node("a", [b]);
		let captured;
		traverseDestructuringAssignmentProperties([a], s => {
			captured = [...s];
		});
		expect(captured[0]).toBe(a);
		expect(captured[1]).toBe(b);
	});

	it("supports Set iterables for patterns", () => {
		const b = leaf("b");
		const a = node("a", new Set([b]));
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([a]), onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("pops the stack between siblings", () => {
		const lens = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a"), leaf("b"), leaf("c")],
			undefined,
			s => lens.push(s.length)
		);
		expect(lens).toEqual([1, 1, 1]);
	});
});
