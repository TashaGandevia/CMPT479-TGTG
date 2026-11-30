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

	it("does nothing for an empty array", () => {
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([], onLeftNode);
		expect(onLeftNode).not.toHaveBeenCalled();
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

	it("recurses into patterns and builds up the stack", () => {
		const c = { id: "c" };
		const d = { id: "d" };
		const b = { id: "b", pattern: new Set([c, d]) };
		const a = { id: "a", pattern: new Set([b]) };
		const e = { id: "e" };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a, e], stack => {
			leaves.push(stack.map(p => p.id));
		});
		expect(leaves).toEqual([["a", "b", "c"], ["a", "b", "d"], ["e"]]);
	});

	it("calls enterNode and exitNode in the right order, including for non-leaf nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b],
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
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
		const inner = { id: "inner" };
		const outer = { id: "outer", pattern: [inner] };
		traverseDestructuringAssignmentProperties([outer], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
	});

	it("works when callbacks are omitted", () => {
		const props = [{ pattern: [{}] }, {}];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
		expect(() =>
			traverseDestructuringAssignmentProperties(
				props,
				undefined,
				undefined,
				undefined
			)
		).not.toThrow();
	});

	it("works with only enterNode or only exitNode", () => {
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		const props = [{ pattern: [{}] }];
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			enterNode,
			undefined
		);
		expect(enterNode).toHaveBeenCalledTimes(2);
		traverseDestructuringAssignmentProperties(
			props,
			undefined,
			undefined,
			exitNode
		);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});

	it("uses the provided stack and leaves it restored afterwards", () => {
		const pre = { id: "pre" };
		const stack = [pre];
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			[a],
			s => seen.push(s.map(p => p.id)),
			undefined,
			undefined,
			stack
		);
		expect(seen).toEqual([["pre", "a"]]);
		expect(stack).toEqual([pre]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const stacks = new Set();
		const props = [{ pattern: [{}] }];
		traverseDestructuringAssignmentProperties(
			props,
			s => stacks.add(s),
			s => stacks.add(s),
			s => stacks.add(s)
		);
		expect(stacks.size).toBe(1);
	});

	it("empties the stack after traversal", () => {
		let captured;
		traverseDestructuringAssignmentProperties([{ pattern: [{}] }], s => {
			captured = s;
		});
		expect(captured).toEqual([]);
	});
});
