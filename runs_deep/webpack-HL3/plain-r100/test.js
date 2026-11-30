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
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("does not throw when no callbacks are given", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
	});

	it("traverses nested patterns and only calls onLeftNode on leaves", () => {
		const leaf1 = { id: "leaf1" };
		const leaf2 = { id: "leaf2" };
		const inner = { id: "inner", pattern: [leaf1] };
		const outer = { id: "outer", pattern: [inner, leaf2] };
		const seen = [];
		traverseDestructuringAssignmentProperties([outer], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([
			["outer", "inner", "leaf1"],
			["outer", "leaf2"]
		]);
	});

	it("calls enterNode and exitNode in the proper order", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const sibling = { id: "sibling" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[parent, sibling],
			stack => events.push("leaf:" + stack.map(p => p.id).join("/")),
			stack => events.push("enter:" + stack.map(p => p.id).join("/")),
			stack => events.push("exit:" + stack.map(p => p.id).join("/"))
		);
		expect(events).toEqual([
			"enter:parent",
			"enter:parent/leaf",
			"leaf:parent/leaf",
			"exit:parent/leaf",
			"exit:parent",
			"enter:sibling",
			"leaf:sibling",
			"exit:sibling"
		]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeft = jest.fn();
		const parent = { id: "p", pattern: [] };
		traverseDestructuringAssignmentProperties([parent], onLeft);
		expect(onLeft).not.toHaveBeenCalled();
	});

	it("still calls enter/exit for a node with an empty pattern", () => {
		const enter = jest.fn();
		const exit = jest.fn();
		const parent = { id: "p", pattern: [] };
		traverseDestructuringAssignmentProperties([parent], undefined, enter, exit);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and empties a provided stack", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = new Set();
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
	});

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		const a = { id: "a", pattern: [{ id: "b" }, { id: "c" }] };
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toHaveLength(0);
	});

	it("treats a property with a falsy pattern as a leaf", () => {
		const onLeft = jest.fn();
		const a = { id: "a", pattern: undefined };
		traverseDestructuringAssignmentProperties([a], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});
});
