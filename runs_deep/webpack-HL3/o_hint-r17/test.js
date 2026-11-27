const traverse = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("returns undefined", () => {
		expect(traverse([])).toBeUndefined();
		expect(traverse([{ id: "a" }])).toBeUndefined();
	});

	it("does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("works without any callbacks", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() => traverse([a])).not.toThrow();
		expect(() => traverse([a], undefined, undefined, undefined)).not.toThrow();
	});

	it("traverses nested patterns in order with enter/leaf/exit", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const e = { id: "e" };
		const events = [];
		traverse(
			[a, e],
			stack => events.push(["leaf", stack.map(p => p.id).join(".")]),
			stack => events.push(["enter", stack.map(p => p.id).join(".")]),
			stack => events.push(["exit", stack.map(p => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "a"],
			["enter", "a.b"],
			["enter", "a.b.c"],
			["leaf", "a.b.c"],
			["exit", "a.b.c"],
			["exit", "a.b"],
			["enter", "a.d"],
			["leaf", "a.d"],
			["exit", "a.d"],
			["exit", "a"],
			["enter", "e"],
			["leaf", "e"],
			["exit", "e"]
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		const inner = { id: "inner" };
		traverse([{ id: "outer", pattern: [inner] }], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0][1]).toBe(inner);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([{ id: "a", pattern: [] }], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("uses and empties the provided stack", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		let snapshot;
		traverse([a], stack_ => (snapshot = [...stack_]), undefined, undefined, stack);
		expect(snapshot).toEqual([root, a]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array to all callbacks and leaves it empty", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverse([{ id: "a", pattern: [{ id: "b" }] }], record, record, record);
		expect(stacks.size).toBe(1);
		const [s] = [...stacks];
		expect(s).toEqual([]);
	});

	it("calls exitNode before popping the property", () => {
		const a = { id: "a" };
		let lengthOnExit;
		let top;
		traverse([a], undefined, undefined, stack => {
			lengthOnExit = stack.length;
			top = stack[stack.length - 1];
		});
		expect(lengthOnExit).toBe(1);
		expect(top).toBe(a);
	});

	it("supports only enterNode or only exitNode", () => {
		const enter = jest.fn();
		traverse([{ id: "a", pattern: [{ id: "b" }] }], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverse([{ id: "a", pattern: [{ id: "b" }] }], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("accepts any iterable of properties", () => {
		const onLeft = jest.fn();
		const a = { id: "a" };
		traverse(new Set([a]), onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});
});
