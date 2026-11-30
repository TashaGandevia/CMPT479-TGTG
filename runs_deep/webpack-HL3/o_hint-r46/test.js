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

	it("works with no callbacks provided", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				nested("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
		expect(seen[0][0]).toBe(a);
		expect(seen[1][0]).toBe(b);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const seen = [];
		traverseDestructuringAssignmentProperties([b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[b, c]]);
	});

	it("traverses nested patterns with the stack of ancestors", () => {
		const d = leaf("d");
		const c = nested("c", [d]);
		const b = nested("b", [c]);
		const e = leaf("e");
		const stacks = [];
		traverseDestructuringAssignmentProperties([b, e], stack => {
			stacks.push(stack.map(p => p.id));
		});
		expect(stacks).toEqual([["b", "c", "d"], ["e"]]);
	});

	it("calls enter, leaf and exit in the right order", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const a = leaf("a");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => events.push("leaf:" + stack.map(p => p.id).join("/")),
			stack => events.push("enter:" + stack.map(p => p.id).join("/")),
			stack => events.push("exit:" + stack.map(p => p.id).join("/"))
		);
		expect(events).toEqual([
			"enter:a",
			"leaf:a",
			"exit:a",
			"enter:b",
			"enter:b/c",
			"leaf:b/c",
			"exit:b/c",
			"exit:b"
		]);
	});

	it("calls enter and exit for leaf properties without onLeftNode", () => {
		const a = leaf("a");
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter, exit);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with only exitNode", () => {
		const a = nested("a", [leaf("b")]);
		const order = [];
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			stack => order.push(stack.map(p => p.id).join("/"))
		);
		expect(order).toEqual(["a/b", "a"]);
	});

	it("uses and restores a provided stack", () => {
		const pre = { id: "pre" };
		const stack = [pre];
		const a = leaf("a");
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

	it("passes the same stack array to all callbacks and leaves it empty", () => {
		const b = leaf("b");
		const a = nested("a", [b]);
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(stacks.size).toBe(1);
		const [only] = [...stacks];
		expect(only).toEqual([]);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const a = nested("a", []);
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("treats falsy pattern as a leaf", () => {
		const a = { id: "a", pattern: undefined };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});
});
