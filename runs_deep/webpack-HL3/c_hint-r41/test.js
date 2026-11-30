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

	it("calls enterNode and exitNode for each property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			undefined,
			stack => events.push(["enter", stack.length, stack[stack.length - 1]]),
			stack => events.push(["exit", stack.length, stack[stack.length - 1]])
		);
		expect(events).toEqual([
			["enter", 1, a],
			["exit", 1, a],
			["enter", 1, b],
			["exit", 1, b]
		]);
	});

	it("recurses into nested patterns and keeps the full stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push(["leaf", [...stack]]),
			stack => events.push(["enter", [...stack]]),
			stack => events.push(["exit", [...stack]])
		);
		expect(events).toEqual([
			["enter", [a]],
			["enter", [a, b]],
			["enter", [a, b, c]],
			["leaf", [a, b, c]],
			["exit", [a, b, c]],
			["exit", [a, b]],
			["exit", [a]]
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toContain(leaf);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const p = { id: "p", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([p], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("uses and empties the provided stack", () => {
		const a = { id: "a" };
		const stack = [];
		let sameRef = false;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				sameRef = s === stack;
			},
			undefined,
			undefined,
			stack
		);
		expect(sameRef).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves existing entries in a provided stack", () => {
		const pre = { id: "pre" };
		const a = { id: "a" };
		const stack = [pre];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[pre, a]]);
		expect(stack).toEqual([pre]);
	});

	it("calls in order for siblings with nested patterns", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const a = { id: "a", pattern: [x] };
		const b = { id: "b", pattern: [y] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, b], s =>
			leaves.push(s.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a.x", "b.y"]);
	});

	it("works with only enterNode provided", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const ids = [];
		traverseDestructuringAssignmentProperties([a], undefined, s =>
			ids.push(s.map(p => p.id).join("."))
		);
		expect(ids).toEqual(["a", "a.b"]);
	});
});
