const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
	const branch = (id, pattern) => ({ id, pattern });

	it("returns undefined and does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		const result = traverseDestructuringAssignmentProperties(
			[],
			onLeft,
			enter,
			exit
		);
		expect(result).toBeUndefined();
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("does not throw when no callbacks are provided", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				branch("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf with the current stack", () => {
		const events = [];
		const a = leaf("a");
		const b = leaf("b");
		traverseDestructuringAssignmentProperties([a, b], stack => {
			events.push(stack.map(s => s.id));
		});
		expect(events).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const paths = [];
		const props = [
			branch("a", [leaf("b"), branch("c", [leaf("d")])]),
			leaf("e")
		];
		traverseDestructuringAssignmentProperties(props, stack => {
			paths.push(stack.map(s => s.id).join("."));
		});
		expect(paths).toEqual(["a.b", "a.c.d", "e"]);
	});

	it("calls enter, leaf and exit in the correct order", () => {
		const log = [];
		const props = [branch("a", [leaf("b")]), leaf("c")];
		const name = stack => stack.map(s => s.id).join(".");
		traverseDestructuringAssignmentProperties(
			props,
			stack => log.push(`leaf:${name(stack)}`),
			stack => log.push(`enter:${name(stack)}`),
			stack => log.push(`exit:${name(stack)}`)
		);
		expect(log).toEqual([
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

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[branch("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].map(s => s.id)).toEqual(["a", "b"]);
	});

	it("passes the same stack array instance and leaves it empty at the end", () => {
		const stacks = new Set();
		const props = [branch("a", [leaf("b")]), leaf("c")];
		const record = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(props, record, record, record);
		expect(stacks.size).toBe(1);
		const [stack] = [...stacks];
		expect(stack).toEqual([]);
	});

	it("uses a provided stack and preserves its existing contents", () => {
		const base = { id: "root" };
		const stack = [base];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("x")],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "x"]]);
		expect(stack).toEqual([base]);
	});

	it("passes property objects themselves in the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const outer = branch("outer", [a, b]);
		const captured = [];
		traverseDestructuringAssignmentProperties([outer], stack => {
			captured.push([...stack]);
		});
		expect(captured).toEqual([
			[outer, a],
			[outer, b]
		]);
		expect(captured[0][0]).toBe(outer);
		expect(captured[0][1]).toBe(a);
	});

	it("works with only enterNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[branch("a", [leaf("b")])],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[branch("a", [leaf("b")])],
			undefined,
			undefined,
			stack => exited.push(stack.map(s => s.id).join("."))
		);
		expect(exited).toEqual(["a.b", "a"]);
	});
});
