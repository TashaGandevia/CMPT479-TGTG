const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties set", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set(),
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).not.toHaveBeenCalled();
		expect(exitNode).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for leaf properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns with a growing stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([["a"], ["b", "c"], ["b", "d"]]);
	});

	it("calls enter, leaf and exit in the correct order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, b],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"leaf:a",
			"exit:a",
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b"
		]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([b], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toEqual([b, c]);
	});

	it("works without any callbacks", () => {
		const b = { pattern: [{}] };
		expect(() =>
			traverseDestructuringAssignmentProperties([b, {}])
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const b = { id: "b", pattern: [{ id: "c" }] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([b], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties([b], undefined, undefined, exit);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("leaves the stack empty after traversal and uses a provided stack", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const root = { id: "root" };
		const stack = [root];
		const snapshots = [];
		traverseDestructuringAssignmentProperties(
			[b],
			s => snapshots.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(snapshots).toEqual([["root", "b", "c"]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array to all callbacks", () => {
		const a = { id: "a" };
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(stacks.size).toBe(1);
	});

	it("supports iterating over a Set of properties", () => {
		const a = { id: "a" };
		const b = { id: "b", pattern: new Set([{ id: "c" }]) };
		const leaves = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a", "b.c"]);
	});
});
