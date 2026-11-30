const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([])).toBeUndefined();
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

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const events = [];
		const a = leaf("a");
		const b = leaf("b");
		traverseDestructuringAssignmentProperties([a, b], stack => {
			events.push(stack.map(p => p.id));
		});
		expect(events).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const events = [];
		const c = leaf("c");
		const b = node("b", [c]);
		const a = node("a", [b]);
		const d = leaf("d");
		traverseDestructuringAssignmentProperties([a, d], stack => {
			events.push(stack.map(p => p.id).join("."));
		});
		expect(events).toEqual(["a.b.c", "d"]);
	});

	it("does not call onLeftNode for properties having a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			stack => onLeft(stack[stack.length - 1].id)
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft).toHaveBeenCalledWith("b");
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const events = [];
		const tree = [node("a", [leaf("b"), leaf("c")]), leaf("d")];
		const id = stack => stack[stack.length - 1].id;
		traverseDestructuringAssignmentProperties(
			tree,
			stack => events.push(`leaf:${id(stack)}`),
			stack => events.push(`enter:${id(stack)}`),
			stack => events.push(`exit:${id(stack)}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:b",
			"leaf:b",
			"exit:b",
			"enter:c",
			"leaf:c",
			"exit:c",
			"exit:a",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("calls enterNode and exitNode even without onLeftNode", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			undefined,
			enter,
			exit
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("passes the same stack array to all callbacks and leaves it empty at the end", () => {
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
		const [stack] = [...stacks];
		expect(stack).toEqual([]);
	});

	it("uses a provided stack and restores it afterwards", () => {
		const initial = leaf("root");
		const stack = [initial];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[leaf("a")],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([initial]);
	});

	it("passes the actual property objects in the stack", () => {
		const c = leaf("c");
		const b = node("b", [c]);
		let captured;
		traverseDestructuringAssignmentProperties([b], stack => {
			captured = stack.slice();
		});
		expect(captured[0]).toBe(b);
		expect(captured[1]).toBe(c);
	});

	it("treats a property with an empty pattern array as a non-leaf", () => {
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

	it("works with iterables such as Set", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set([leaf("a"), leaf("b")]),
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});
});
