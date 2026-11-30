const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([], jest.fn())).toBe(
			undefined
		);
	});

	it("does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(new Set(), onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for each leaf property with stack containing it", () => {
		const seen = [];
		const a = leaf("a");
		const b = leaf("b");
		traverseDestructuringAssignmentProperties([a, b], (stack) => {
			seen.push(stack.map((p) => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds up the stack", () => {
		const seen = [];
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", new Set([c, d]));
		const a = node("a", [b]);
		const e = leaf("e");
		traverseDestructuringAssignmentProperties([a, e], (stack) => {
			seen.push(stack.map((p) => p.id).join("."));
		});
		expect(seen).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("calls enterNode and exitNode in the right order, for leaves and non-leaves", () => {
		const events = [];
		const c = leaf("c");
		const b = node("b", [c]);
		const d = leaf("d");
		const ids = (stack) => stack.map((p) => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[b, d],
			(s) => events.push(`leaf:${ids(s)}`),
			(s) => events.push(`enter:${ids(s)}`),
			(s) => events.push(`exit:${ids(s)}`)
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

	it("does not call onLeftNode for properties that have a pattern", () => {
		const onLeft = jest.fn();
		const b = node("b", [leaf("c")]);
		traverseDestructuringAssignmentProperties([b], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map((p) => p.id)).toEqual(["b", "c"]);
	});

	it("works when callbacks are omitted", () => {
		const properties = [node("a", [leaf("b")]), leaf("c")];
		expect(() =>
			traverseDestructuringAssignmentProperties(properties)
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				properties,
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only some callbacks", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(2);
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
		const base = leaf("base");
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("x")],
			(s) => seen.push(s.map((p) => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "x"]]);
		expect(stack).toEqual([base]);
	});

	it("leaves the stack empty after traversal and passes the same stack instance", () => {
		const stacks = new Set();
		const lengths = [];
		const properties = [node("a", [leaf("b")])];
		traverseDestructuringAssignmentProperties(
			properties,
			(s) => {
				stacks.add(s);
				lengths.push(s.length);
			},
			(s) => stacks.add(s),
			(s) => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
		expect(lengths).toEqual([2]);
		expect([...stacks][0]).toEqual([]);
	});

	it("exit sees the same stack content as enter for each property", () => {
		const enters = [];
		const exits = [];
		const properties = [node("a", [leaf("b"), leaf("c")]), leaf("d")];
		traverseDestructuringAssignmentProperties(
			properties,
			undefined,
			(s) => enters.push(s[s.length - 1].id),
			(s) => exits.push(s[s.length - 1].id)
		);
		expect(enters).toEqual(["a", "b", "c", "d"]);
		expect(exits).toEqual(["b", "c", "a", "d"]);
	});
});
