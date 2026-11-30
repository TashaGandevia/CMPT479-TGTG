const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(new Set(), onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("works with arrays as properties", () => {
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"]]);
	});

	it("traverses nested patterns and builds up the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: new Set([c, d]) };
		const a = { id: "a", pattern: new Set([b]) };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties(new Set([a, e]), stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([["a", "b", "c"], ["a", "b", "d"], ["e"]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: new Set([leaf]) };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([parent]), onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain === undefined;
	});

	it("calls enter and exit in the right order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: new Set([c]) };
		const a = { id: "a" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			new Set([b, a]),
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b",
			"enter:a",
			"leaf:a",
			"exit:a"
		]);
	});

	it("works when callbacks are omitted", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: new Set([b]) };
		expect(() =>
			traverseDestructuringAssignmentProperties(new Set([a]))
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				new Set([a]),
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only enterNode", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: new Set([b]) };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set([a]),
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const a = { id: "a" };
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set([a]),
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("leaves the stack empty after traversal and uses the provided stack", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: new Set([b]) };
		const stack = [];
		traverseDestructuringAssignmentProperties(
			new Set([a]),
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("passes the same stack array to callbacks and respects an initial stack", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		const arrays = [];
		const snapshots = [];
		traverseDestructuringAssignmentProperties(
			new Set([a]),
			s => {
				arrays.push(s);
				snapshots.push(s.map(p => p.id));
			},
			s => arrays.push(s),
			s => arrays.push(s),
			stack
		);
		expect(snapshots).toEqual([["root", "a"]]);
		expect(arrays.every(s => s === stack)).toBe(true);
		expect(stack).toEqual([root]);
	});
});
