const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined and does nothing for an empty list", () => {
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

	it("calls onLeftNode for each leaf property with the stack", () => {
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
		const d = leaf("d");
		const b = node("b", [c, d]);
		const a = node("a", [b]);
		const e = leaf("e");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			seen.push(stack.map(p => p.id).join("."));
		});
		expect(seen).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("calls enter and exit in the correct order for all nodes", () => {
		const c = leaf("c");
		const b = node("b", [c]);
		const d = leaf("d");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push("leaf:" + stack.map(p => p.id).join("")),
			stack => events.push("enter:" + stack.map(p => p.id).join("")),
			stack => events.push("exit:" + stack.map(p => p.id).join(""))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:bc",
			"leaf:bc",
			"exit:bc",
			"exit:b",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const inner = leaf("inner");
		const outer = node("outer", [inner]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0].slice()).toEqual([outer, inner]);
	});

	it("works when callbacks are omitted or undefined", () => {
		const props = [node("a", [leaf("b")]), leaf("c")];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				props,
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only enterNode", () => {
		const props = [node("a", [leaf("b")])];
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(props, undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const props = [node("a", [leaf("b")])];
		const order = [];
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			stack => order.push(stack.length)
		);
		expect(order).toEqual([2, 1]);
	});

	it("uses and restores a provided stack", () => {
		const pre = leaf("pre");
		const stack = [pre];
		const a = leaf("a");
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => lengths.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([[pre, a]]);
		expect(stack).toEqual([pre]);
	});

	it("passes the same stack array instance to all callbacks and empties it at the end", () => {
		const b = leaf("b");
		const a = node("a", [b]);
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(stacks.size).toBe(1);
		const [s] = [...stacks];
		expect(s).toEqual([]);
	});

	it("treats an empty pattern array as a pattern (truthy), not calling onLeftNode", () => {
		const p = node("p", []);
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([p], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
