const traverse = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("returns undefined", () => {
		expect(traverse([])).toBeUndefined();
		expect(traverse([{ id: "a" }])).toBeUndefined();
	});

	it("does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("works without any callbacks", () => {
		const props = [{ id: "a" }, { id: "b", pattern: new Set([{ id: "c" }]) }];
		expect(() => traverse(props)).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and calls callbacks in order", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const events = [];
		const rec = name => stack =>
			events.push(`${name}:${stack.map(p => p.id).join(".")}`);
		traverse([a, b], rec("leaf"), rec("enter"), rec("exit"));
		expect(events).toEqual([
			"enter:a",
			"leaf:a",
			"exit:a",
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"enter:b.d",
			"leaf:b.d",
			"exit:b.d",
			"exit:b"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeft = jest.fn();
		traverse([parent], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([]);
	});

	it("passes the same stack array to every callback and empties it afterwards", () => {
		const stacks = new Set();
		const collect = stack => stacks.add(stack);
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		traverse(props, collect, collect, collect);
		expect(stacks.size).toBe(1);
		const [stack] = [...stacks];
		expect(stack).toEqual([]);
	});

	it("uses a provided stack and keeps its existing entries", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const snapshots = [];
		traverse([a], s => snapshots.push([...s]), null, null, stack);
		expect(snapshots).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("accepts iterable patterns such as Sets", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: new Set([c]) };
		const seen = [];
		traverse([b], stack => seen.push(stack.map(p => p.id)));
		expect(seen).toEqual([["b", "c"]]);
	});

	it("treats empty-array pattern as a pattern (no leaf call)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([{ id: "a", pattern: [] }], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("handles deep nesting", () => {
		const leaf = { id: "d" };
		const props = [
			{ id: "a", pattern: [{ id: "b", pattern: [{ id: "c", pattern: [leaf] }] }] }
		];
		const paths = [];
		traverse(props, stack => paths.push(stack.map(p => p.id).join("/")));
		expect(paths).toEqual(["a/b/c/d"]);
	});
});
