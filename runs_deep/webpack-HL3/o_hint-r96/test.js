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
				nested("a", [leaf("b")]),
				leaf("c")
			])
		).not.toThrow();
	});

	it("traverses nested patterns with stack paths", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const a = nested("a", [b]);
		const d = leaf("d");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, d], (stack) => {
			seen.push(stack.map((p) => p.id));
		});
		expect(seen).toEqual([["a", "b", "c"], ["d"]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = leaf("inner");
		const outer = nested("outer", [inner]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([outer, inner]);
	});

	it("calls enter and exit in the correct order", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const d = leaf("d");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			(s) => events.push("leaf:" + s.map((p) => p.id).join(".")),
			(s) => events.push("enter:" + s.map((p) => p.id).join(".")),
			(s) => events.push("exit:" + s.map((p) => p.id).join("."))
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

	it("passes the same stack array to all callbacks and empties it afterwards", () => {
		const stacks = new Set();
		const record = (s) => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")]), leaf("c")],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing entries", () => {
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

	it("supports enter without leaf or exit callbacks", () => {
		const a = nested("a", [leaf("b")]);
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("supports exit only", () => {
		const b = leaf("b");
		const a = nested("a", [b]);
		const order = [];
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			(s) => order.push(s.map((p) => p.id).join("."))
		);
		expect(order).toEqual(["a.b", "a"]);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
	});
});
