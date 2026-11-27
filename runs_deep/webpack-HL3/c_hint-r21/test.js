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

	it("works with no callbacks provided", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const leafs = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			leafs.push(stack.slice());
		});
		expect(leafs).toEqual([[a, b, c]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([b], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toBeDefined();
	});

	it("calls enter, leaf and exit in the right order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push(["leaf", stack.map(p => p.id).join(".")]),
			stack => events.push(["enter", stack.map(p => p.id).join(".")]),
			stack => events.push(["exit", stack.map(p => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "b"],
			["enter", "b.c"],
			["leaf", "b.c"],
			["exit", "b.c"],
			["exit", "b"],
			["enter", "d"],
			["leaf", "d"],
			["exit", "d"]
		]);
	});

	it("uses the same stack array and empties it when done", () => {
		const stacks = new Set();
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		const record = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(props, record, record, record);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided initial stack and preserves its content", () => {
		const root = { id: "root" };
		const stack = [root];
		const a = { id: "a" };
		const leafs = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => leafs.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(leafs).toEqual([[root, a]]);
		expect(stack).toEqual([root]);
	});

	it("works with only enterNode", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const entered = [];
		traverseDestructuringAssignmentProperties([a], undefined, stack =>
			entered.push(stack.length)
		);
		expect(entered).toEqual([1, 2]);
	});

	it("works with only exitNode", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			stack => exited.push(stack[stack.length - 1])
		);
		expect(exited).toEqual([b, a]);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("handles multiple siblings at multiple depths", () => {
		const a1 = { id: "a1" };
		const a2 = { id: "a2" };
		const a = { id: "a", pattern: [a1, a2] };
		const b = { id: "b" };
		const paths = [];
		traverseDestructuringAssignmentProperties([a, b], stack =>
			paths.push(stack.map(p => p.id).join("/"))
		);
		expect(paths).toEqual(["a/a1", "a/a2", "b"]);
	});
});
