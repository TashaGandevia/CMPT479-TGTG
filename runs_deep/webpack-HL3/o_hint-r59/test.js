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

	it("calls enter, leaf and exit in order", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const calls = [];
		traverse(
			[a, b],
			s => calls.push(["leaf", s.map(x => x.id).join(".")]),
			s => calls.push(["enter", s.map(x => x.id).join(".")]),
			s => calls.push(["exit", s.map(x => x.id).join(".")])
		);
		expect(calls).toEqual([
			["enter", "a"],
			["leaf", "a"],
			["exit", "a"],
			["enter", "b"],
			["leaf", "b"],
			["exit", "b"]
		]);
	});

	it("recurses into nested patterns and does not call onLeftNode for non-leaf", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const calls = [];
		const name = s => s.map(x => x.id).join(".");
		traverse(
			[a],
			s => calls.push("leaf:" + name(s)),
			s => calls.push("enter:" + name(s)),
			s => calls.push("exit:" + name(s))
		);
		expect(calls).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"exit:a"
		]);
	});

	it("handles siblings within nested patterns", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const z = { id: "z" };
		const a = { id: "a", pattern: [x, y] };
		const leaves = [];
		traverse([a, z], s => leaves.push(s.map(p => p.id).join(".")));
		expect(leaves).toEqual(["a.x", "a.y", "z"]);
	});

	it("works without any callbacks", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		expect(() => traverse([a])).not.toThrow();
		expect(() => traverse([a], undefined, undefined, undefined)).not.toThrow();
	});

	it("works with only some callbacks", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		const exit = jest.fn();
		traverse([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		traverse([a], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("uses and restores a provided stack", () => {
		const pre = { id: "pre" };
		const stack = [pre];
		const a = { id: "a", pattern: [{ id: "b" }] };
		const seen = [];
		traverse([a], s => seen.push(s.map(p => p.id)), undefined, undefined, stack);
		expect(seen).toEqual([["pre", "a", "b"]]);
		expect(stack).toEqual([pre]);
	});

	it("empties the default stack after traversal and passes the same stack object", () => {
		const stacks = new Set();
		const a = { id: "a", pattern: [{ id: "b" }] };
		let last;
		traverse(
			[a],
			s => {
				stacks.add(s);
				last = s;
			},
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
		expect(last).toHaveLength(0);
	});

	it("treats an empty pattern array as non-leaf (truthy)", () => {
		const a = { id: "a", pattern: [] };
		const leaf = jest.fn();
		const enter = jest.fn();
		traverse([a], leaf, enter);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(leaf).not.toHaveBeenCalled();
	});

	it("works with iterables like Set", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const leaf = jest.fn();
		traverse(new Set([a, b]), leaf);
		expect(leaf).toHaveBeenCalledTimes(2);
	});
});
