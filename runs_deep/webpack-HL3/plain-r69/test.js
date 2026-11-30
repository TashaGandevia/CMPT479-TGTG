"use strict";

const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties array", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for leaf properties with the stack containing the property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: new Set([leaf]) };
		const seen = [];
		traverseDestructuringAssignmentProperties([parent], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["parent", "leaf"]]);
	});

	it("calls enterNode and exitNode in correct order for nested structures", () => {
		const leaf1 = { id: "l1" };
		const leaf2 = { id: "l2" };
		const parent = { id: "p", pattern: [leaf1, leaf2] };
		const sibling = { id: "s" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[parent, sibling],
			stack => events.push(`leaf:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join(".")}`)
		);
		expect(events).toEqual([
			"enter:p",
			"enter:p.l1",
			"leaf:p.l1",
			"exit:p.l1",
			"enter:p.l2",
			"leaf:p.l2",
			"exit:p.l2",
			"exit:p",
			"enter:s",
			"leaf:s",
			"exit:s"
		]);
	});

	it("works when callbacks are omitted", () => {
		const props = [{ pattern: [{}] }, {}];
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
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const order = [];
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			stack => order.push(stack.length)
		);
		expect(order).toEqual([2, 1]);
	});

	it("uses the provided stack and leaves it restored after traversal", () => {
		const existing = { id: "existing" };
		const stack = [existing];
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x", pattern: [{ id: "y" }] }],
			s => {
				expect(s).toBe(stack);
				lengths.push(s.length);
			},
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([3]);
		expect(stack).toEqual([existing]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const instances = new Set();
		const record = s => instances.add(s);
		traverseDestructuringAssignmentProperties(
			[{ pattern: [{}] }, {}],
			record,
			record,
			record
		);
		expect(instances.size).toBe(1);
	});

	it("handles deeply nested patterns", () => {
		const depth = 5;
		let node = { id: 0 };
		for (let i = 1; i < depth; i++) {
			node = { id: i, pattern: [node] };
		}
		let maxLen = 0;
		const onLeft = jest.fn(s => {
			maxLen = Math.max(maxLen, s.length);
		});
		traverseDestructuringAssignmentProperties([node], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(maxLen).toBe(depth);
	});

	it("treats a property with an empty pattern as non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ pattern: [] }],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
