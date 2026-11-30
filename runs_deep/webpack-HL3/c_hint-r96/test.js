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
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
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

	it("does not call onLeftNode for properties with a pattern, but recurses", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const seen = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a, b, c]]);
	});

	it("calls enterNode and exitNode in the proper order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push(`leaf:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join(".")}`)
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

	it("works with only enterNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const ids = [];
		traverseDestructuringAssignmentProperties([a], undefined, undefined, s => {
			ids.push(s.map(p => p.id).join("."));
		});
		expect(ids).toEqual(["a.b", "a"]);
	});

	it("leaves the stack empty after traversal and shares the same stack object", () => {
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		traverseDestructuringAssignmentProperties(props, record, record, record);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing entries", () => {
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

	it("treats an empty pattern array as a pattern (truthy) and does not call onLeftNode", () => {
		const a = { id: "a", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("handles multiple siblings at multiple levels", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const z = { id: "z" };
		const a = { id: "a", pattern: [x, y] };
		const b = { id: "b", pattern: [z] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, b], s =>
			leaves.push(s.map(p => p.id).join("."))
		);
		expect(leaves).toEqual(["a.x", "a.y", "b.z"]);
	});
});
