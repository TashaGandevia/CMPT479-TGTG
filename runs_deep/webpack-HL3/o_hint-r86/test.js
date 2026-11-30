const traverse = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("returns undefined", () => {
		expect(traverse([])).toBeUndefined();
		expect(traverse([{ id: "a" }])).toBeUndefined();
	});

	it("does nothing for an empty property list", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("works without any callbacks", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		expect(() => traverse(props)).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("recurses into patterns and does not call onLeftNode for non-leaf nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const seen = [];
		traverse([a], stack => seen.push([...stack]));
		expect(seen).toEqual([[a, b, c]]);
	});

	it("calls enter, leaf and exit in the right order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const events = [];
		traverse(
			[b, d],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("passes the same stack array to all callbacks and leaves it empty at the end", () => {
		const stacks = new Set();
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		const record = s => stacks.add(s);
		traverse(props, record, record, record);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing entries", () => {
		const base = { id: "base" };
		const a = { id: "a" };
		const stack = [base];
		const seen = [];
		traverse([a], s => seen.push([...s]), undefined, undefined, stack);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a" };
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([a], undefined, enter);
		traverse([a], undefined, undefined, exit);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("treats a property with an empty pattern array as non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("handles multiple siblings with nested patterns", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const z = { id: "z" };
		const a = { id: "a", pattern: [x, y] };
		const b = { id: "b", pattern: [z] };
		const leaves = [];
		traverse([a, b], s => leaves.push(s.map(p => p.id).join("/")));
		expect(leaves).toEqual(["a/x", "a/y", "b/z"]);
	});
});
