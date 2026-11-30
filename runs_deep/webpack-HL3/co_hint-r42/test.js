const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const branch = (id, pattern) => ({ id, pattern });

	it("returns undefined and does nothing for empty properties", () => {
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

	it("does not throw when no callbacks are given", () => {
		const props = [leaf("a"), branch("b", [leaf("c")])];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const c = leaf("c");
		const b = branch("b", [c]);
		const d = leaf("d");
		const a = branch("a", [b, d]);
		const leaves = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.d"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = leaf("x");
		const outer = branch("o", [inner]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].includes(outer)).toBe(true);
	});

	it("calls enter and exit in the correct order", () => {
		const c = leaf("c");
		const b = branch("b", [c]);
		const d = leaf("d");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push("leaf:" + stack.map(p => p.id).join("")),
			stack => events.push("enter:" + stack.map(p => p.id).join("")),
			stack => events.push("exit:" + stack.map(p => p.id).join(""))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:bc",
			"leaf:bc",
			"exit:bc",
			"exit:b",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("works with only enterNode or only exitNode", () => {
		const a = branch("a", [leaf("b")]);
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array instance and empties it afterwards", () => {
		const a = branch("a", [leaf("b")]);
		const stacks = new Set();
		const userStack = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			userStack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(userStack)).toBe(true);
		expect(userStack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
		const pre = { id: "pre" };
		const a = leaf("a");
		const userStack = [pre];
		const snapshots = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => snapshots.push([...s]),
			undefined,
			undefined,
			userStack
		);
		expect(snapshots).toEqual([[pre, a]]);
		expect(userStack).toEqual([pre]);
	});

	it("pops the stack after each sibling", () => {
		const a = leaf("a");
		const b = leaf("b");
		const lengths = [];
		traverseDestructuringAssignmentProperties([a, b], s => lengths.push(s.length));
		expect(lengths).toEqual([1, 1]);
	});

	it("treats an empty-array pattern as truthy (no leaf call)", () => {
		const a = branch("a", []);
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
	});
});
