const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([], jest.fn())).toBe(
			undefined
		);
	});

	it("does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("works with only properties and no callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([leaf("a"), node("b", [leaf("c")])])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf with the current stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns depth-first with full stack paths", () => {
		const props = [
			node("a", [leaf("b"), node("c", [leaf("d")])]),
			leaf("e")
		];
		const leaves = [];
		traverseDestructuringAssignmentProperties(props, stack => {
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

	it("calls enter and exit in the correct order", () => {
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

	it("works with enter/exit only when onLeftNode is not provided", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			undefined,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(2);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array to all callbacks and empties it at the end", () => {
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing contents", () => {
		const base = leaf("base");
		const stack = [base];
		const paths = [];
		traverseDestructuringAssignmentProperties(
			[leaf("x")],
			s => paths.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(paths).toEqual([["base", "x"]]);
		expect(stack).toEqual([base]);
	});

	it("stack contains the actual property objects", () => {
		const inner = leaf("b");
		const outer = node("a", [inner]);
		let captured;
		traverseDestructuringAssignmentProperties([outer], stack => {
			captured = stack.slice();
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
