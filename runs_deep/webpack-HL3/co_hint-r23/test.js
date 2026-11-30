const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([], () => {})).toBe(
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
		const props = [node("a", [leaf("b")]), leaf("c")];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf with the stack containing it", () => {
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

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			onLeft
		);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enter and exit in depth-first order", () => {
		const events = [];
		const props = [node("a", [leaf("b")]), leaf("c")];
		traverseDestructuringAssignmentProperties(
			props,
			stack => events.push(`leaf:${stack[stack.length - 1].id}`),
			stack => events.push(`enter:${stack[stack.length - 1].id}`),
			stack => events.push(`exit:${stack[stack.length - 1].id}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:b",
			"leaf:b",
			"exit:b",
			"exit:a",
			"enter:c",
			"leaf:c",
			"exit:c"
		]);
	});

	it("exit sees the same stack as enter for the node", () => {
		const enterSnapshots = [];
		const exitSnapshots = [];
		const props = [node("a", [node("b", [leaf("c")])])];
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			stack => enterSnapshots.push(stack.map(p => p.id).join("/")),
			stack => exitSnapshots.push(stack.map(p => p.id).join("/"))
		);
		expect(enterSnapshots).toEqual(["a", "a/b", "a/b/c"]);
		expect(exitSnapshots).toEqual(["a/b/c", "a/b", "a"]);
	});

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			() => {},
			() => {},
			() => {},
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses a provided initial stack as a prefix", () => {
		const root = leaf("root");
		const stack = [root];
		const paths = [];
		traverseDestructuringAssignmentProperties(
			[leaf("x")],
			s => paths.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(paths).toEqual([["root", "x"]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const instances = new Set();
		const record = s => instances.add(s);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")])],
			record,
			record,
			record
		);
		expect(instances.size).toBe(1);
	});

	it("works with only enterNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(3);
	});

	it("works with only exitNode", () => {
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(3);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [])],
			onLeft,
			enter
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
	});
});
