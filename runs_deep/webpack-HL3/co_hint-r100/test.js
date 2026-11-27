const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = (id) => ({ id });
	const nested = (id, pattern) => ({ id, pattern });

	it("returns undefined", () => {
		expect(traverseDestructuringAssignmentProperties([], jest.fn())).toBe(
			undefined
		);
	});

	it("does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("works without any callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				nested("b", [leaf("c")])
			])
		).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = leaf("a");
		const b = leaf("b");
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const seen = [];
		traverseDestructuringAssignmentProperties([b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[b, c]]);
	});

	it("calls enter and exit in depth-first order", () => {
		const c = leaf("c");
		const b = nested("b", [c]);
		const d = leaf("d");
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push(["left", stack.map(p => p.id).join(".")]),
			stack => events.push(["enter", stack.map(p => p.id).join(".")]),
			stack => events.push(["exit", stack.map(p => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "b"],
			["enter", "b.c"],
			["left", "b.c"],
			["exit", "b.c"],
			["exit", "b"],
			["enter", "d"],
			["left", "d"],
			["exit", "d"]
		]);
	});

	it("passes the same stack array and empties it afterwards", () => {
		const stacks = new Set();
		const cb = stack => stacks.add(stack);
		const props = [nested("a", [leaf("b")]), leaf("c")];
		traverseDestructuringAssignmentProperties(props, cb, cb, cb);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing entries", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = leaf("a");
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

	it("handles deeply nested patterns", () => {
		const z = leaf("z");
		const props = [nested("a", [nested("b", [nested("c", [z])])])];
		const depths = [];
		traverseDestructuringAssignmentProperties(props, stack =>
			depths.push(stack.map(p => p.id))
		);
		expect(depths).toEqual([["a", "b", "c", "z"]]);
	});

	it("treats a property with an empty pattern array as having a pattern", () => {
		const p = nested("a", []);
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([p], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("works with only enterNode or only exitNode", () => {
		const a = leaf("a");
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exit);
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("pops the stack after each property so siblings do not accumulate", () => {
		const seen = [];
		const props = [leaf("a"), leaf("b"), leaf("c")];
		traverseDestructuringAssignmentProperties(props, s =>
			seen.push(s.length)
		);
		expect(seen).toEqual([1, 1, 1]);
	});
});
