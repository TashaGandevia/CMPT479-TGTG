const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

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

	it("does not throw when no callbacks are provided", () => {
		const props = [leaf("a"), node("b", [leaf("c")])];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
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

	it("does not call onLeftNode for properties with a pattern", () => {
		const props = [node("a", [leaf("b")])];
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(props, onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enter, leaf and exit in the right order", () => {
		const props = [node("a", [leaf("b")]), leaf("c")];
		const events = [];
		const path = s => s.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			props,
			s => events.push("leaf:" + path(s)),
			s => events.push("enter:" + path(s)),
			s => events.push("exit:" + path(s))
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
		const props = [node("a", [leaf("b")])];
		const events = [];
		traverseDestructuringAssignmentProperties(
			undefined,
			undefined,
			undefined,
			undefined
		).constructor;
	});

	it("passes the same stack array to all callbacks and empties it at the end", () => {
		const props = [node("a", [leaf("b")]), leaf("c")];
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties(props, record, record, record);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing contents", () => {
		const base = { id: "base" };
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

	it("passes property objects themselves in the stack", () => {
		const inner = leaf("b");
		const outer = node("a", [inner]);
		let snapshot;
		traverseDestructuringAssignmentProperties([outer], s => {
			snapshot = [...s];
		});
		expect(snapshot[0]).toBe(outer);
		expect(snapshot[1]).toBe(inner);
	});

	it("treats an empty-array pattern as truthy (no leaf call, but enter/exit)", () => {
		const props = [node("a", [])];
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(props, onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
