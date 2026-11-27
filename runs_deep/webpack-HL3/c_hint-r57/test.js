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

	it("calls enter/exit for each property and onLeftNode only for leaves", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, a],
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
			["enter", "a"],
			["leaf", "a"],
			["exit", "a"]
		]);
	});

	it("does not call onLeftNode for a property with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "x", pattern: [] }],
			onLeft
		);
		expect(onLeft).not.toHaveBeenCalled();
	});

	it("treats an empty-array pattern as truthy (no leaf callback, enter/exit still called)", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "x", pattern: [] }],
			undefined,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("handles deeply nested patterns and shares one stack", () => {
		const d = { id: "d" };
		const c = { id: "c", pattern: [d] };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const stacks = [];
		let ref;
		traverseDestructuringAssignmentProperties([a], stack => {
			stacks.push(stack.slice());
			if (ref) expect(stack).toBe(ref);
			ref = stack;
		});
		expect(stacks).toEqual([[a, b, c, d]]);
	});

	it("pops the stack after each property so it is empty at the end", () => {
		const stack = [];
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		traverseDestructuringAssignmentProperties(props, undefined, undefined, undefined, stack);
		expect(stack).toEqual([]);
	});

	it("uses a provided initial stack as prefix", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[root, a]]);
		expect(stack).toEqual([root]);
	});

	it("enter is called before leaf and exit after leaf", () => {
		const order = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "a" }],
			() => order.push("leaf"),
			() => order.push("enter"),
			() => order.push("exit")
		);
		expect(order).toEqual(["enter", "leaf", "exit"]);
	});

	it("works with only exitNode provided", () => {
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a" }, { id: "b" }],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("works with only enterNode provided on nested patterns", () => {
		const names = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }, { id: "c" }] }],
			undefined,
			stack => names.push(stack.map(p => p.id).join("/"))
		);
		expect(names).toEqual(["a", "a/b", "a/c"]);
	});
});
