const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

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
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("works with no callbacks at all", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", new Set([leaf("c")]))
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], (stack) => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and tracks the stack path", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", new Set([c, d]));
		const a = leaf("a");
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, b], (stack) => {
			leaves.push(stack.map((p) => p.id).join("."));
		});
		expect(leaves).toEqual(["a", "b.c", "b.d"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = leaf("inner");
		const outer = node("outer", [inner]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([outer, inner]);
	});

	it("calls enterNode and exitNode in the right order", () => {
		const c = leaf("c");
		const b = node("b", [c]);
		const a = leaf("a");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			(stack) => events.push("leaf:" + stack.map((p) => p.id).join(".")),
			(stack) => events.push("enter:" + stack.map((p) => p.id).join(".")),
			(stack) => events.push("exit:" + stack.map((p) => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"leaf:a",
			"exit:a",
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b"
		]);
	});

	it("passes the same stack array to all callbacks, empty after completion", () => {
		const stacks = new Set();
		const record = (stack) => stacks.add(stack);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and restores it afterwards", () => {
		const base = leaf("base");
		const stack = [base];
		const a = leaf("a");
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			(s) => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("works with only enterNode and exitNode provided", () => {
		const a = node("a", [leaf("b")]);
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter, exit);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("handles deeply nested patterns", () => {
		const deep = leaf("z");
		const tree = node("x", [node("y", [deep])]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([tree], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map((p) => p.id)).toEqual(["x", "y", "z"]);
	});

	it("propagates errors thrown by callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([leaf("a")], () => {
				throw new Error("boom");
			})
		).toThrow("boom");
	});
});
