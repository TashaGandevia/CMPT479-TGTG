const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties array", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("does not throw when no callbacks are provided", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				props,
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and tracks the stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([["a", "b", "c"], ["a", "d"], ["e"]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain(inner);
	});

	it("calls enter and exit in depth-first order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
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
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("enter is called for pattern properties and leaf properties alike", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([parent], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("uses the provided stack and leaves it empty after traversal", () => {
		const stack = [];
		const a = { id: "a", pattern: [{ id: "b" }] };
		let sameStack = true;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				sameStack = sameStack && s === stack;
			},
			s => {
				sameStack = sameStack && s === stack;
			},
			s => {
				sameStack = sameStack && s === stack;
			},
			stack
		);
		expect(sameStack).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			s => lengths.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(lengths[0][0]).toBe(base);
		expect(lengths[0]).toHaveLength(2);
		expect(stack).toEqual([base]);
	});

	it("pops the stack between siblings", () => {
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "a" }, { id: "b" }, { id: "c" }],
			s => depths.push(s.length)
		);
		expect(depths).toEqual([1, 1, 1]);
	});

	it("treats an empty pattern array as a pattern (no leaf call)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
