const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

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

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([leaf("a"), node("b", [leaf("c")])])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf with the stack", () => {
		const events = [];
		const a = leaf("a");
		const b = leaf("b");
		traverseDestructuringAssignmentProperties([a, b], stack => {
			events.push(stack.map(p => p.id));
		});
		expect(events).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and reports full paths on leaves", () => {
		const paths = [];
		const props = [
			node("a", [leaf("b"), node("c", [leaf("d")])]),
			leaf("e")
		];
		traverseDestructuringAssignmentProperties(props, stack => {
			paths.push(stack.map(p => p.id).join("."));
		});
		expect(paths).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("does not call onLeftNode for nodes with patterns", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enter and exit in proper order", () => {
		const events = [];
		const props = [node("a", [leaf("b")]), leaf("c")];
		traverseDestructuringAssignmentProperties(
			props,
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"leaf:a.b",
			"exit:a.b",
			"exit:a",
			"enter:c",
			"leaf:c",
			"exit:c"
		]);
	});

	it("works with enter/exit only (no onLeftNode)", () => {
		const events = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			s => events.push("enter" + s.length),
			s => events.push("exit" + s.length)
		);
		expect(events).toEqual(["enter1", "enter2", "exit2", "exit1"]);
	});

	it("uses and restores a provided stack", () => {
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

	it("leaves the default stack empty at the end (stack is same object during traversal)", () => {
		const stacks = new Set();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
		const [s] = [...stacks];
		expect(s).toEqual([]);
	});

	it("passes the actual property objects in the stack", () => {
		const inner = leaf("b");
		const outer = node("a", [inner]);
		let captured;
		traverseDestructuringAssignmentProperties([outer], s => {
			captured = s.slice();
		});
		expect(captured[0]).toBe(outer);
		expect(captured[1]).toBe(inner);
	});

	it("treats an empty pattern array as a pattern (no leaf call)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [])],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
