const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const node = (id, pattern) => ({ id, pattern });

	it("returns undefined and does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		const result = traverseDestructuringAssignmentProperties(
			[],
			onLeft,
			enter,
			exit
		);
		expect(result).toBeUndefined();
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([leaf("a"), node("b", [leaf("c")])])
		).not.toThrow();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and records the full stack path", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", [c, d]);
		const a = leaf("a");
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a", "b.c", "b.d"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = leaf("inner");
		const outer = node("outer", [inner]);
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});

	it("calls enter and exit in depth-first order", () => {
		const c = leaf("c");
		const b = node("b", [c]);
		const a = leaf("a");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, a],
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
			"enter:a",
			"leaf:a",
			"exit:a"
		]);
	});

	it("uses the provided stack and leaves it restored afterwards", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = node("a", [leaf("b")]);
		const depths = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => depths.push(s.map(p => p.id).join(".")),
			undefined,
			undefined,
			stack
		);
		expect(depths).toEqual(["base.a.b"]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array to all callbacks", () => {
		const a = leaf("a");
		const stacks = [];
		const collect = s => stacks.push(s);
		traverseDestructuringAssignmentProperties([a], collect, collect, collect);
		expect(stacks).toHaveLength(3);
		expect(stacks[0]).toBe(stacks[1]);
		expect(stacks[1]).toBe(stacks[2]);
		expect(stacks[0]).toEqual([]);
	});

	it("calls exit even when no onLeftNode is provided", () => {
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[leaf("a"), leaf("b")],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("handles deeply nested patterns", () => {
		const deep = node("a", [node("b", [node("c", [leaf("d")])])]);
		let maxDepth = 0;
		const leaves = [];
		traverseDestructuringAssignmentProperties(
			[deep],
			s => leaves.push(s.map(p => p.id).join("")),
			s => {
				maxDepth = Math.max(maxDepth, s.length);
			}
		);
		expect(maxDepth).toBe(4);
		expect(leaves).toEqual(["abcd"]);
	});

	it("treats a property with an empty pattern array as non-leaf (truthy)", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			[node("a", [])],
			onLeft,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(onLeft).not.toHaveBeenCalled();
	});
});
