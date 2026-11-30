const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties array", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).not.toHaveBeenCalled();
		expect(exitNode).not.toHaveBeenCalled();
	});

	it("does not throw when all callbacks are omitted", () => {
		const props = [{ id: "a" }, { id: "b", pattern: new Set([{ id: "c" }]) }];
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with stack containing it", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: new Set([c, d]) };
		const a = { id: "a", pattern: new Set([b]) };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("calls enterNode and exitNode in the right order for all nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push("leaf:" + stack.map(p => p.id).join("")),
			stack => events.push("enter:" + stack.map(p => p.id).join("")),
			stack => events.push("exit:" + stack.map(p => p.id).join(""))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:ab",
			"enter:abc",
			"leaf:abc",
			"exit:abc",
			"exit:ab",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toContain(b);
	});

	it("still traverses nested patterns when onLeftNode is not given", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const entered = [];
		traverseDestructuringAssignmentProperties([a], undefined, stack =>
			entered.push(stack[stack.length - 1].id)
		);
		expect(entered).toEqual(["a", "b"]);
	});

	it("works without enterNode but with exitNode", () => {
		const a = { id: "a" };
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], null, null, exitNode);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("uses the same stack array and leaves it empty afterwards", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const stacks = new Set();
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves pre-existing items in a provided stack", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		let snapshot;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				snapshot = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(snapshot).toEqual([root, a]);
		expect(stack).toEqual([root]);
	});

	it("treats a property with an empty pattern as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});
});
```

Wait — the last test is wrong: an empty array pattern is truthy, so `property.pattern` is truthy and the leaf callback is not called. Here is the corrected complete file:

```js
const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties array", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).not.toHaveBeenCalled();
		expect(exitNode).not.toHaveBeenCalled();
	});

	it("does not throw when all callbacks are omitted", () => {
		const props = [{ id: "a" }, { id: "b", pattern: new Set([{ id: "c" }]) }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with stack containing it", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("traverses nested patterns and builds the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: new Set([c, d]) };
		const a = { id: "a", pattern: new Set([b]) };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("calls enterNode and exitNode in the right order for all nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push("leaf:" + stack.map(p => p.id).join("")),
			stack => events.push("enter:" + stack.map(p => p.id).join("")),
			stack => events.push("exit:" + stack.map(p => p.id).join(""))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:ab",
			"enter:abc",
			"leaf:abc",
			"exit:abc",
			"exit:ab",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toContain(b);
	});

	it("still traverses nested patterns when onLeftNode is not given", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const entered = [];
		traverseDestructuringAssignmentProperties([a], undefined, stack =>
			entered.push(stack[stack.length - 1].id)
		);
		expect(entered).toEqual(["a", "b"]);
	});

	it("works without enterNode but with exitNode", () => {
		const a = { id: "a" };
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], null, null, exitNode);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("uses the same stack array and leaves it empty afterwards", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const stacks = new Set();
		const stack = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
		expect(stack).toEqual([]);
	});

	it("preserves pre-existing items in a provided stack", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		let snapshot;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				snapshot = s.slice();
			},
			undefined,
			undefined,
			stack
		);
		expect(snapshot).toEqual([root, a]);
		expect(stack).toEqual([root]);
	});

	it("treats a property with an empty (truthy) pattern as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});
});
