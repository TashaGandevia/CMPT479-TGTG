const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
	const branch = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([], jest.fn())).toBe(
			undefined
		);
	});

	it("does nothing for an empty property set", () => {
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
				branch("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const c = leaf("c");
		const b = branch("b", new Set([c]));
		const seen = [];
		traverseDestructuringAssignmentProperties([b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[b, c]]);
	});

	it("calls enter and exit in depth-first order", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = branch("b", [c, d]);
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

	it("passes the same stack array to all callbacks", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[branch("a", [leaf("b")])],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
	});

	it("empties the stack after traversal and uses a provided stack", () => {
		const stack = [];
		const enter = jest.fn(s => {
			expect(s).toBe(stack);
		});
		traverseDestructuringAssignmentProperties(
			[branch("a", [leaf("b")]), leaf("c")],
			undefined,
			enter,
			undefined,
			stack
		);
		expect(enter).toHaveBeenCalledTimes(3);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
		const root = leaf("root");
		const stack = [root];
		const a = leaf("a");
		let snapshot;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				snapshot = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(snapshot).toEqual([root, a]);
		expect(stack).toEqual([root]);
	});

	it("works with only exitNode provided", () => {
		const a = leaf("a");
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("handles deeply nested patterns", () => {
		const z = leaf("z");
		const tree = branch("a", [branch("b", [branch("c", [z])])]);
		let depth;
		traverseDestructuringAssignmentProperties([tree], stack => {
			depth = stack.map(p => p.id);
		});
		expect(depth).toEqual(["a", "b", "c", "z"]);
	});

	it("treats an empty pattern as a branch (no leaf callback)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[branch("a", [])],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
