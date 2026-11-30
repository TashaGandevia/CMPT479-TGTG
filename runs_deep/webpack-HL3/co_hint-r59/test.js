const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const nested = (id, pattern) => ({ id, pattern });

	it("returns undefined and does nothing with empty properties", () => {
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

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([leaf("a")])
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				[nested("a", [leaf("b")])],
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], (stack) => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("does not call onLeftNode for properties with a pattern, but recurses", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const a = nested("a", [b]);
		const seen = [];
		traverseDestructuringAssignmentProperties([a], (stack) => {
			seen.push(stack.map((p) => p.id));
		});
		expect(seen).toEqual([["a", "b", "c"]]);
	});

	it("calls enter and exit in depth-first order with correct stacks", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = nested("b", [c]);
		const a = nested("a", [b, d]);
		const e = leaf("e");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, e],
			(stack) => events.push("leaf:" + stack.map((p) => p.id).join(".")),
			(stack) => events.push("enter:" + stack.map((p) => p.id).join(".")),
			(stack) => events.push("exit:" + stack.map((p) => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"enter:a.d",
			"leaf:a.d",
			"exit:a.d",
			"exit:a",
			"enter:e",
			"leaf:e",
			"exit:e"
		]);
	});

	it("leaves the stack empty after traversal when a stack is supplied", () => {
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")]), leaf("c")],
			() => {},
			() => {},
			() => {},
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses the provided initial stack as a prefix", () => {
		const root = leaf("root");
		const a = leaf("a");
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			(s) => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[root, a]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const instances = new Set();
		const record = (s) => instances.add(s);
		traverseDestructuringAssignmentProperties(
			[nested("a", [leaf("b")])],
			record,
			record,
			record
		);
		expect(instances.size).toBe(1);
	});

	it("treats an empty pattern array as a pattern (truthy) and does not call onLeftNode", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[nested("a", [])],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with only enterNode or only exitNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a"), leaf("b")],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a"), leaf("b")],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});
});
