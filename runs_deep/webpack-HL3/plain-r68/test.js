const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(new Set(), onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for leaf properties with the stack containing the property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => seen.push([...stack])
		);
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and maintains the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const events = [];
		const ids = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[b, a],
			stack => events.push(`leaf ${ids(stack)}`),
			stack => events.push(`enter ${ids(stack)}`),
			stack => events.push(`exit ${ids(stack)}`)
		);
		expect(events).toEqual([
			"enter b",
			"enter b.c",
			"leaf b.c",
			"exit b.c",
			"enter b.d",
			"leaf b.d",
			"exit b.d",
			"exit b",
			"enter a",
			"leaf a",
			"exit a"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([outer, inner]);
	});

	it("works with optional callbacks omitted", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() => traverseDestructuringAssignmentProperties([a])).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties([a], undefined, undefined, undefined)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("leaves the provided stack empty after traversal", () => {
		const stack = [];
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties([a], jest.fn(), jest.fn(), jest.fn(), stack);
		expect(stack).toEqual([]);
	});

	it("uses the provided initial stack as a prefix", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[root, a]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const a = { id: "a" };
		const instances = new Set();
		const record = s => instances.add(s);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(instances.size).toBe(1);
	});

	it("handles deeply nested patterns", () => {
		const leaf = { id: "leaf" };
		const l2 = { id: "l2", pattern: [leaf] };
		const l1 = { id: "l1", pattern: [l2] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([l1], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([l1, l2, leaf]);
	});

	it("treats a property with an empty pattern set as a non-leaf", () => {
		const a = { id: "a", pattern: new Set() };
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});
});
```

Wait — the last test is incorrect: a `Set` object is truthy, so `property.pattern` is truthy and the recursion happens with no children, meaning `onLeft` is never called. Here is the corrected final test:

```js
const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(new Set(), onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for leaf properties with the stack containing the property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack =>
			seen.push([...stack])
		);
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and maintains the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const events = [];
		const ids = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[b, a],
			stack => events.push(`leaf ${ids(stack)}`),
			stack => events.push(`enter ${ids(stack)}`),
			stack => events.push(`exit ${ids(stack)}`)
		);
		expect(events).toEqual([
			"enter b",
			"enter b.c",
			"leaf b.c",
			"exit b.c",
			"enter b.d",
			"leaf b.d",
			"exit b.d",
			"exit b",
			"enter a",
			"leaf a",
			"exit a"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([outer, inner]);
	});

	it("works with optional callbacks omitted", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() => traverseDestructuringAssignmentProperties([a])).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				[a],
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("leaves the provided stack empty after traversal", () => {
		const stack = [];
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties(
			[a],
			jest.fn(),
			jest.fn(),
			jest.fn(),
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses the provided initial stack as a prefix", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[root, a]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const a = { id: "a" };
		const instances = new Set();
		const record = s => instances.add(s);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(instances.size).toBe(1);
	});

	it("handles deeply nested patterns", () => {
		const leaf = { id: "leaf" };
		const l2 = { id: "l2", pattern: [leaf] };
		const l1 = { id: "l1", pattern: [l2] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([l1], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([l1, l2, leaf]);
	});

	it("treats a property with an empty pattern set as a non-leaf", () => {
		const a = { id: "a", pattern: new Set() };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});
});
