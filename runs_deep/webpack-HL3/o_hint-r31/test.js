const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const nested = (id, pattern) => ({ id, pattern });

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

	it("does not throw when all callbacks are missing", () => {
		const props = [leaf("a"), nested("b", [leaf("c")])];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const a = nested("a", [b]);
		const d = leaf("d");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, d], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a, b, c], [d]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([b], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enter and exit in depth-first order", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const d = leaf("d");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push(`leaf:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join(".")}`)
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

	it("works with only enterNode", () => {
		const a = leaf("a");
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(1);
	});

	it("works with only exitNode", () => {
		const a = leaf("a");
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("uses and restores a provided stack", () => {
		const pre = leaf("pre");
		const a = leaf("a");
		const stack = [pre];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[pre, a]]);
		expect(stack).toEqual([pre]);
	});

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")]), leaf("c")],
			jest.fn(),
			jest.fn(),
			jest.fn(),
			stack
		);
		expect(stack).toHaveLength(0);
	});

	it("passes the same stack array instance to every callback", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const a = nested("a", []);
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
