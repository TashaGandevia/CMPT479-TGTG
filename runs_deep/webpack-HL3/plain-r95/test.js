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

	it("calls onLeftNode for each leaf property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.map(p => p.id));
		});
		expect(seen).toEqual([["a"], ["b"]]);
	});

	it("calls enterNode and exitNode around each property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => events.push(`left:${stack[stack.length - 1].id}`),
			stack => events.push(`enter:${stack[stack.length - 1].id}`),
			stack => events.push(`exit:${stack[stack.length - 1].id}`)
		);
		expect(events).toEqual([
			"enter:a",
			"left:a",
			"exit:a",
			"enter:b",
			"left:b",
			"exit:b"
		]);
	});

	it("recurses into nested patterns and does not call onLeftNode for non-leaf", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const events = [];
		const snap = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[a, e],
			stack => events.push(`left:${snap(stack)}`),
			stack => events.push(`enter:${snap(stack)}`),
			stack => events.push(`exit:${snap(stack)}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"left:a.b.c",
			"exit:a.b.c",
			"enter:a.b.d",
			"left:a.b.d",
			"exit:a.b.d",
			"exit:a.b",
			"exit:a",
			"enter:e",
			"left:e",
			"exit:e"
		]);
	});

	it("works when callbacks are undefined", () => {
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

	it("only calls the provided callbacks", () => {
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([{ pattern: [{}, {}] }], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(2);
	});

	it("uses and empties the provided stack", () => {
		const stack = [];
		const a = { pattern: [{}] };
		let maxLen = 0;
		let sameRef = true;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				sameRef = sameRef && s === stack;
				maxLen = Math.max(maxLen, s.length);
			},
			undefined,
			undefined,
			stack
		);
		expect(sameRef).toBe(true);
		expect(maxLen).toBe(2);
		expect(stack).toEqual([]);
	});

	it("respects a pre-populated stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const lengths = [];
		traverseDestructuringAssignmentProperties(
			[{ id: "x" }],
			s => lengths.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(lengths).toEqual([["base", "x"]]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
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

	it("works with iterables such as Sets", () => {
		const a = { id: "a" };
		const b = { id: "b", pattern: new Set([{ id: "c" }]) };
		const seen = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), stack =>
			seen.push(stack.map(p => p.id).join("."))
		);
		expect(seen).toEqual(["a", "b.c"]);
	});
});
