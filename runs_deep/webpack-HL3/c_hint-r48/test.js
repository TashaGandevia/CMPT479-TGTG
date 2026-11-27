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

	it("does not throw when no callbacks are provided", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("calls enter, leaf, exit in order for flat properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			s => events.push(["left", s.map(x => x.id)]),
			s => events.push(["enter", s.map(x => x.id)]),
			s => events.push(["exit", s.map(x => x.id)])
		);
		expect(events).toEqual([
			["enter", ["a"]],
			["left", ["a"]],
			["exit", ["a"]],
			["enter", ["b"]],
			["left", ["b"]],
			["exit", ["b"]]
		]);
	});

	it("recurses into nested patterns and does not call onLeftNode for non-leaf nodes", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => events.push(["left", s.map(x => x.id).join(".")]),
			s => events.push(["enter", s.map(x => x.id).join(".")]),
			s => events.push(["exit", s.map(x => x.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "a"],
			["enter", "a.b"],
			["enter", "a.b.c"],
			["left", "a.b.c"],
			["exit", "a.b.c"],
			["enter", "a.b.d"],
			["left", "a.b.d"],
			["exit", "a.b.d"],
			["exit", "a.b"],
			["exit", "a"]
		]);
	});

	it("works with only enterNode", () => {
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }],
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("passes the same stack array to every callback and leaves it empty afterwards", () => {
		const stacks = new Set();
		const cb = s => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }],
			cb,
			cb,
			cb
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and keeps its existing contents", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("propagates exceptions thrown by callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([{ id: "a" }], () => {
				throw new Error("boom");
			})
		).toThrow("boom");
	});
});
