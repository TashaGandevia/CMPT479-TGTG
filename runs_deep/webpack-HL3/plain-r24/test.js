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

	it("does not throw when no callbacks are provided", () => {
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

	it("traverses nested patterns with the full path in the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const e = { id: "e" };
		const a = { id: "a", pattern: [b, e] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([
			["a", "b", "c"],
			["a", "b", "d"],
			["a", "e"]
		]);
	});

	it("calls enter, leaf and exit in the right order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const events = [];
		traverseDestructuringAssignmentProperties(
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

	it("does not call onLeftNode for properties with a pattern", () => {
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toContain(inner);
	});

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		const props = [{ id: "a", pattern: [{ id: "b" }] }, { id: "c" }];
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("preserves pre-existing items in a provided stack", () => {
		const base = { id: "base" };
		const stack = [base];
		const a = { id: "a" };
		let snapshot;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				snapshot = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(snapshot).toEqual([base, a]);
		expect(stack).toEqual([base]);
	});

	it("passes the same stack array to all callbacks", () => {
		const a = { id: "a" };
		const stacks = [];
		const push = s => stacks.push(s);
		traverseDestructuringAssignmentProperties([a], push, push, push);
		expect(stacks).toHaveLength(3);
		expect(stacks[0]).toBe(stacks[1]);
		expect(stacks[1]).toBe(stacks[2]);
	});

	it("works with only enterNode or only exitNode", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enter);
		expect(enter).toHaveBeenCalledTimes(2);

		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(2);
	});

	it("works with Set inputs for patterns", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: new Set([c]) };
		const onLeft = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([b]), onLeft);
		expect(onLeft).toHaveBeenCalledTimes(1);
	});
});
