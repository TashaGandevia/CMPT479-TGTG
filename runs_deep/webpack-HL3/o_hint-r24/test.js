const traverse = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("returns undefined", () => {
		expect(traverse([])).toBeUndefined();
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

	it("calls onLeftNode for leaf properties with stack containing the property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverse([a, b], stack => seen.push([...stack]));
		expect(seen).toEqual([[a], [b]]);
	});

	it("calls enter, leaf, exit in order for a leaf", () => {
		const a = { id: "a" };
		const calls = [];
		traverse(
			[a],
			() => calls.push("leaf"),
			() => calls.push("enter"),
			() => calls.push("exit")
		);
		expect(calls).toEqual(["enter", "leaf", "exit"]);
	});

	it("traverses nested patterns depth-first and does not call onLeftNode for non-leaf", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const calls = [];
		traverse(
			[a, b],
			stack => calls.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => calls.push("enter:" + stack.map(p => p.id).join(".")),
			stack => calls.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(calls).toEqual([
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

	it("works with only some callbacks provided", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		expect(() => traverse([a], undefined, enter)).not.toThrow();
		expect(enter).toHaveBeenCalledTimes(2);
		const leaf = jest.fn();
		expect(() => traverse([a], leaf)).not.toThrow();
		expect(leaf).toHaveBeenCalledTimes(1);
		const exit = jest.fn();
		expect(() => traverse([a], undefined, undefined, exit)).not.toThrow();
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and restores a provided stack", () => {
		const root = { id: "root" };
		const stack = [root];
		const a = { id: "a" };
		const seen = [];
		traverse([a], s => seen.push([...s]), undefined, undefined, stack);
		expect(seen).toEqual([[root, a]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array to all callbacks and leaves it empty after", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverse([a], record, record, record);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("treats an empty pattern array as a pattern (truthy), not a leaf", () => {
		const a = { id: "a", pattern: [] };
		const leaf = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([a], leaf, enter, exit);
		expect(leaf).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("handles deep nesting", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		let depth;
		traverse([a], s => {
			depth = s.map(p => p.id);
		});
		expect(depth).toEqual(["a", "b", "c"]);
	});
});
