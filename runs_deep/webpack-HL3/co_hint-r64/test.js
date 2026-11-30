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

	it("works with no callbacks at all", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf with stack containing the leaf", () => {
		const seen = [];
		const a = leaf("a");
		const b = leaf("b");
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns with the full stack path", () => {
		const leaves = [];
		const tree = [
			node("a", [leaf("b"), node("c", [leaf("d")])]),
			leaf("e")
		];
		traverseDestructuringAssignmentProperties(tree, stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enter and exit in correct order (depth-first)", () => {
		const events = [];
		const tree = [node("a", [leaf("b"), leaf("c")]), leaf("d")];
		traverseDestructuringAssignmentProperties(
			tree,
			stack => events.push(`leaf:${stack.map(p => p.id).join("")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join("")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join("")}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:ab",
			"leaf:ab",
			"exit:ab",
			"enter:ac",
			"leaf:ac",
			"exit:ac",
			"exit:a",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("passes the same stack array to all callbacks and empties it after", () => {
		const stacks = new Set();
		const cb = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			cb,
			cb,
			cb
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing entries", () => {
		const base = { id: "base" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["base", "a"]]);
		expect(stack).toEqual([base]);
	});

	it("works with only enterNode or only exitNode", () => {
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

	it("treats a property with an empty pattern array as a non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [])],
			onLeft,
			enter
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
	});
});
