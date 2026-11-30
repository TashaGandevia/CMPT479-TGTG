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

	it("calls onLeftNode for leaf properties, with the stack containing the property", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("recurses into patterns and builds a nested stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b.c", "a.b.d", "e"]);
	});

	it("does not call onLeftNode for properties with a pattern", () => {
		const leaf = { id: "leaf" };
		const parent = { id: "parent", pattern: [leaf] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const d = { id: "d" };
		const events = [];
		const path = stack => stack.map(p => p.id).join(".");
		traverseDestructuringAssignmentProperties(
			[a, d],
			stack => events.push(`leaf:${path(stack)}`),
			stack => events.push(`enter:${path(stack)}`),
			stack => events.push(`exit:${path(stack)}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"exit:a",
			"enter:d",
			"leaf:d",
			"exit:d"
		]);
	});

	it("works when callbacks are omitted", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		expect(() => {
			traverseDestructuringAssignmentProperties([a]);
		}).not.toThrow();
		expect(() => {
			traverseDestructuringAssignmentProperties([a], undefined, undefined, undefined);
		}).not.toThrow();
	});

	it("works with only some callbacks provided", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, enterNode);
		expect(enterNode).toHaveBeenCalledTimes(2);

		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], undefined, undefined, exitNode);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});

	it("leaves the stack empty after traversal when a stack is passed", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const stack = [];
		traverseDestructuringAssignmentProperties([a], undefined, undefined, undefined, stack);
		expect(stack).toEqual([]);
	});

	it("uses the provided initial stack and preserves existing entries", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const stack = [root];
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["root", "a"]]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const a = { id: "a" };
		const stacks = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => stacks.push(s),
			s => stacks.push(s),
			s => stacks.push(s)
		);
		expect(stacks).toHaveLength(3);
		expect(stacks[0]).toBe(stacks[1]);
		expect(stacks[1]).toBe(stacks[2]);
	});

	it("supports Set as the properties container", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: new Set([b]) };
		const leaves = [];
		traverseDestructuringAssignmentProperties(new Set([a]), stack => {
			leaves.push(stack.map(p => p.id).join("."));
		});
		expect(leaves).toEqual(["a.b"]);
	});
});
