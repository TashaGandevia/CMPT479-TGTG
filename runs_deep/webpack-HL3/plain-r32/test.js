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

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and builds the stack path", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([
			["a", "b", "c"],
			["a", "b", "d"],
			["e"]
		]);
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b],
			stack => events.push(`leaf:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join(".")}`)
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b"
		]);
	});

	it("does not call onLeftNode for properties that have a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([]);
	});

	it("works without any callbacks", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		expect(() =>
			traverseDestructuringAssignmentProperties([a])
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("leaves the stack empty after traversal and uses a provided stack", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const stack = [];
		let maxLen = 0;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				maxLen = Math.max(maxLen, s.length);
			},
			undefined,
			undefined,
			stack
		);
		expect(maxLen).toBe(2);
		expect(stack).toEqual([]);
	});

	it("keeps pre-existing stack entries as a prefix", () => {
		const pre = { id: "pre" };
		const a = { id: "a" };
		const stack = [pre];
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
		expect(snapshot).toEqual([pre, a]);
		expect(stack).toEqual([pre]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const a = { id: "a" };
		const stacks = new Set();
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
	});
});
