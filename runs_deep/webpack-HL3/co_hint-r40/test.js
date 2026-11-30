const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties.js");

describe("traverseDestructuringAssignmentProperties", () => {
	const leaf = id => ({ id });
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

	it("does not throw when all callbacks are omitted", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([
				leaf("a"),
				node("b", [leaf("c")])
			])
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

	it("does not call onLeftNode for properties with a pattern", () => {
		const c = leaf("c");
		const b = node("b", [c]);
		const seen = [];
		traverseDestructuringAssignmentProperties([b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[b, c]]);
	});

	it("calls enter, leaf, exit in the correct order with nested stacks", () => {
		const c = leaf("c");
		const d = leaf("d");
		const b = node("b", [c, d]);
		const a = leaf("a");
		const events = [];
		const ids = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[b, a],
			stack => events.push(`leaf:${ids(stack)}`),
			stack => events.push(`enter:${ids(stack)}`),
			stack => events.push(`exit:${ids(stack)}`)
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"enter:b.d",
			"leaf:b.d",
			"exit:b.d",
			"exit:b",
			"enter:a",
			"leaf:a",
			"exit:a"
		]);
	});

	it("passes the same stack array to all callbacks and empties it at the end", () => {
		const stacks = new Set();
		const record = stack => stacks.add(stack);
		traverseDestructuringAssignmentProperties(
			[node("a", [leaf("b")]), leaf("c")],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing entries", () => {
		const base = leaf("base");
		const stack = [base];
		const a = leaf("a");
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("works with only enterNode", () => {
		const b = leaf("b");
		const a = node("a", [b]);
		const depths = [];
		traverseDestructuringAssignmentProperties([a], undefined, stack =>
			depths.push(stack.length)
		);
		expect(depths).toEqual([1, 2]);
	});

	it("works with only exitNode, exiting children before parents", () => {
		const b = leaf("b");
		const a = node("a", [b]);
		const exited = [];
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			stack => exited.push(stack[stack.length - 1])
		);
		expect(exited).toEqual([b, a]);
	});

	it("treats a property with an empty pattern array as a non-leaf", () => {
		const a = node("a", []);
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeft, enter, exit);
		// empty array is truthy, so it's traversed as pattern
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("handles deeply nested patterns", () => {
		const e = leaf("e");
		const tree = node("a", [node("b", [node("c", [node("d", [e])])])]);
		let maxDepth = 0;
		let leafPath;
		traverseDestructuringAssignmentProperties(
			[tree],
			stack => {
				leafPath = stack.map(p => p.id).join("");
			},
			stack => {
				maxDepth = Math.max(maxDepth, stack.length);
			}
		);
		expect(maxDepth).toBe(5);
		expect(leafPath).toBe("abcde");
	});
});
