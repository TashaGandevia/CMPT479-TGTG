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

	it("does not throw when all callbacks are omitted", () => {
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

	it("traverses nested patterns and tracks the stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([
			["a", "b", "c"],
			["a", "d"]
		]);
	});

	it("calls enter and exit in the correct order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a],
			stack => events.push("leaf:" + stack.map(p => p.id).join("")),
			stack => events.push("enter:" + stack.map(p => p.id).join("")),
			stack => events.push("exit:" + stack.map(p => p.id).join(""))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:ab",
			"enter:abc",
			"leaf:abc",
			"exit:abc",
			"exit:ab",
			"exit:a"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const onLeft = jest.fn();
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		traverseDestructuringAssignmentProperties(props, onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
		expect(onLeft.mock.calls[0][0]).toEqual([]); // stack popped afterwards
	});

	it("empties the stack after traversal and uses the same stack array", () => {
		const stacks = new Set();
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		traverseDestructuringAssignmentProperties(
			props,
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
		expect([...stacks][0]).toEqual([]);
	});

	it("uses a provided stack and preserves existing entries", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		const snapshots = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => snapshots.push([...s]),
			undefined,
			undefined,
			stack
		);
		expect(snapshots).toEqual([[base, a]]);
		expect(stack).toEqual([base]);
	});

	it("treats a property with an empty pattern array as a non-leaf", () => {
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

	it("works with only enterNode and only exitNode", () => {
		const props = [{ id: "a" }, { id: "b" }];
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(props, undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(props, undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("visits siblings in order", () => {
		const order = [];
		traverseDestructuringAssignmentProperties(
			[{ id: 1 }, { id: 2, pattern: [{ id: 3 }, { id: 4 }] }, { id: 5 }],
			stack => order.push(stack[stack.length - 1].id)
		);
		expect(order).toEqual([1, 3, 4, 5]);
	});
});
