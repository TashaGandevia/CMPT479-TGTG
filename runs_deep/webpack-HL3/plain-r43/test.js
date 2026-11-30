const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for empty properties", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const seen = [];
		traverseDestructuringAssignmentProperties([parent], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[parent, leaf]]);
	});

	it("calls enter, leaf, and exit in the correct order", () => {
		const leaf1 = { id: "l1" };
		const leaf2 = { id: "l2" };
		const parent = { id: "p", pattern: [leaf1, leaf2] };
		const sibling = { id: "s" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[parent, sibling],
			stack => events.push(["leaf", stack.map(p => p.id).join(".")]),
			stack => events.push(["enter", stack.map(p => p.id).join(".")]),
			stack => events.push(["exit", stack.map(p => p.id).join(".")])
		);
		expect(events).toEqual([
			["enter", "p"],
			["enter", "p.l1"],
			["leaf", "p.l1"],
			["exit", "p.l1"],
			["enter", "p.l2"],
			["leaf", "p.l2"],
			["exit", "p.l2"],
			["exit", "p"],
			["enter", "s"],
			["leaf", "s"],
			["exit", "s"]
		]);
	});

	it("works when callbacks are omitted", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(props, undefined, undefined, undefined)
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(props, null, null, null)
		).not.toThrow();
	});

	it("works with only enterNode", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(props, undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
	});

	it("works with only exitNode", () => {
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(props, undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		const props = [{ id: "a", pattern: [{ id: "b" }, { id: "c" }] }, { id: "d" }];
		traverseDestructuringAssignmentProperties(
			props,
			() => {},
			() => {},
			() => {},
			stack
		);
		expect(stack).toEqual([]);
	});

	it("uses the same stack array for all callbacks", () => {
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [{ id: "b" }] }],
			record,
			record,
			record
		);
		expect(stacks.size).toBe(1);
	});

	it("appends to a provided initial stack", () => {
		const root = { id: "root" };
		const stack = [root];
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.slice()),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([[root, a]]);
		expect(stack).toEqual([root]);
	});

	it("handles deeply nested patterns", () => {
		const d = { id: "d" };
		const c = { id: "c", pattern: [d] };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const depths = [];
		traverseDestructuringAssignmentProperties([a], undefined, s =>
			depths.push(s.length)
		);
		expect(depths).toEqual([1, 2, 3, 4]);
	});

	it("treats a property with an empty pattern array as a non-leaf", () => {
		const p = { id: "p", pattern: [] };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([p], onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("propagates errors thrown by callbacks", () => {
		expect(() =>
			traverseDestructuringAssignmentProperties([{ id: "a" }], () => {
				throw new Error("boom");
			})
		).toThrow("boom");
	});
});
