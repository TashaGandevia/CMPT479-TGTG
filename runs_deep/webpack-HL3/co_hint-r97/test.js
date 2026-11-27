const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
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

	it("does not throw when no callbacks are given", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const c = leaf("c");
		const b = node("b", [c]);
		const seen = [];
		traverseDestructuringAssignmentProperties([b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[b, c]]);
	});

	it("calls enter and exit in depth-first order", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", [c, d]);
		const a = leaf("a");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, a],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"enter:b.d",
			"leaf:b.d",
			"exit:b.d",
			"exit:b",
			"enter:a",
			"leaf:a",
			"exit:a"
		]);
	});

	it("works with only enterNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a"), leaf("b")],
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

	it("passes the same stack array to all callbacks and empties it afterward", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		const customStack = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			record,
			record,
			record,
			customStack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(customStack)).toBe(true);
		expect(customStack).toEqual([]);
	});

	it("preserves existing elements in a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			s => lengths.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(lengths[0][0]).toBe(base);
		expect(lengths[0]).toHaveLength(2);
		expect(stack).toEqual([base]);
	});

	it("handles deeply nested patterns", () => {
		const e = leaf("e");
		const tree = node("a", [node("b", [node("c", [node("d", [e])])])]);
		const depths = [];
		traverseDestructuringAssignmentProperties([tree], stack =>
			depths.push(stack.map(p => p.id).join(""))
		);
		expect(depths).toEqual(["abcde"]);
	});

	it("treats a property with an empty pattern array as a non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [])],
			onLeft,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});
});
