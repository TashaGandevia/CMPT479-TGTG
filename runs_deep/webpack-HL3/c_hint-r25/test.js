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

	it("does not throw when no callbacks are provided", () => {
		const props = [{ id: "a" }, { id: "b", pattern: new Set([{ id: "c" }]) }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("recurses into patterns and builds a nested stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: new Set([c, d]) };
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id).join("."));
		});
		expect(seen).toEqual(["a", "b.c", "b.d"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toEqual([]);
	});

	it("calls enterNode and exitNode in the right order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a" };
		const events = [];
		const id = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[b, a],
			stack => events.push(`leaf:${id(stack)}`),
			stack => events.push(`enter:${id(stack)}`),
			stack => events.push(`exit:${id(stack)}`)
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b",
			"enter:a",
			"leaf:a",
			"exit:a"
		]);
	});

	it("leaves the stack empty after traversal and shares one stack", () => {
		const stacks = new Set();
		const stack = [];
		const b = { id: "b", pattern: [{ id: "c" }] };
		traverseDestructuringAssignmentProperties(
			[b, { id: "a" }],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stack).toEqual([]);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
	});

	it("uses a provided initial stack as a prefix", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		let captured;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				captured = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(captured).toEqual([root, a]);
		expect(stack).toEqual([root]);
	});

	it("works with only exitNode provided", () => {
		const a = { id: "a" };
		const exitNode = jest.fn(stack => stack.length);
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveReturnedWith(1);
	});

	it("handles deeply nested patterns", () => {
		const leaf = { id: "z" };
		const tree = {
			id: "x",
			pattern: [{ id: "y", pattern: [leaf] }]
		};
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[tree],
			stack => depths.push(stack.length)
		);
		expect(depths).toEqual([3]);
	});
});
```

Wait — one test above is wrong. Here is the corrected complete file:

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

	it("does not throw when no callbacks are provided", () => {
		const props = [{ id: "a" }, { id: "b", pattern: new Set([{ id: "c" }]) }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("recurses into patterns and builds a nested stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: new Set([c, d]) };
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id).join("."));
		});
		expect(seen).toEqual(["a", "b.c", "b.d"]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const ids = [];
		traverseDestructuringAssignmentProperties([outer], stack => {
			ids.push(stack[stack.length - 1].id);
		});
		expect(ids).toEqual(["inner"]);
	});

	it("calls enterNode and exitNode in the right order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a" };
		const events = [];
		const id = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[b, a],
			stack => events.push(`leaf:${id(stack)}`),
			stack => events.push(`enter:${id(stack)}`),
			stack => events.push(`exit:${id(stack)}`)
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b",
			"enter:a",
			"leaf:a",
			"exit:a"
		]);
	});

	it("leaves the stack empty after traversal and shares one stack", () => {
		const stacks = new Set();
		const stack = [];
		const b = { id: "b", pattern: [{ id: "c" }] };
		traverseDestructuringAssignmentProperties(
			[b, { id: "a" }],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s),
			stack
		);
		expect(stack).toEqual([]);
		expect(stacks.size).toBe(1);
		expect(stacks.has(stack)).toBe(true);
	});

	it("uses a provided initial stack as a prefix", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		let captured;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				captured = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(captured).toEqual([root, a]);
		expect(stack).toEqual([root]);
	});

	it("works with only exitNode provided", () => {
		const a = { id: "a" };
		const exitNode = jest.fn(stack => stack.length);
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveReturnedWith(1);
	});

	it("handles deeply nested patterns", () => {
		const leaf = { id: "z" };
		const tree = {
			id: "x",
			pattern: [{ id: "y", pattern: [leaf] }]
		};
		const depths = [];
		traverseDestructuringAssignmentProperties([tree], stack =>
			depths.push(stack.length)
		);
		expect(depths).toEqual([3]);
	});
});
