const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties array", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).not.toHaveBeenCalled();
		expect(exitNode).not.toHaveBeenCalled();
	});

	it("does not throw when no callbacks are provided", () => {
		const props = [{ id: "a" }, { id: "b", pattern: new Set([{ id: "c" }]) }];
		expect(() => traverseDestructuringAssignmentProperties(props)).not.toThrow();
	});

	it("calls onLeftNode for each leaf property with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a, b], stack => {
			seen.push([...stack]);
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("traverses nested patterns and keeps the full path in the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: [c, d] };
		const a = { id: "a", pattern: [b] };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([["a", "b", "c"], ["a", "b", "d"], ["e"]]);
	});

	it("calls enter and exit for every node in order, including non-leaf nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b],
			stack => events.push(`leaf:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join(".")}`)
		);
		expect(events).toEqual([
			"enter:b",
			"enter:b.c",
			"leaf:b.c",
			"exit:b.c",
			"exit:b"
		]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const onLeftNode = jest.fn();
		const parent = { id: "p", pattern: [{ id: "child" }] };
		traverseDestructuringAssignmentProperties([parent], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(onLeftNode.mock.calls[0][0]).toBeDefined();
	});

	it("works with iterable patterns such as Sets", () => {
		const x = { id: "x" };
		const y = { id: "y" };
		const root = { id: "root", pattern: new Set([x, y]) };
		const leaves = [];
		traverseDestructuringAssignmentProperties([root], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([
			["root", "x"],
			["root", "y"]
		]);
	});

	it("uses and restores a provided stack", () => {
		const existing = { id: "existing" };
		const stack = [existing];
		const a = { id: "a" };
		const paths = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => paths.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(paths).toEqual([["existing", "a"]]);
		expect(stack).toEqual([existing]);
	});

	it("passes the same stack array instance to all callbacks and empties it after", () => {
		const instances = new Set();
		const record = s => instances.add(s);
		const props = [{ id: "a", pattern: [{ id: "b" }] }];
		traverseDestructuringAssignmentProperties(props, record, record, record);
		expect(instances.size).toBe(1);
		const [stack] = [...instances];
		expect(stack).toEqual([]);
	});

	it("treats a property with an empty pattern array as non-leaf (pattern is truthy)", () => {
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: [] }],
			onLeftNode,
			enterNode,
			exitNode
		);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});

	it("treats a property with a falsy pattern as a leaf", () => {
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[{ id: "a", pattern: undefined }, { id: "b", pattern: null }],
			onLeftNode
		);
		expect(onLeftNode).toHaveBeenCalledTimes(2);
	});

	it("works with only enterNode or only exitNode", () => {
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		const props = [{ id: "a" }, { id: "b" }];
		traverseDestructuringAssignmentProperties(props, undefined, enterNode);
		expect(enterNode).toHaveBeenCalledTimes(2);
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});
});
