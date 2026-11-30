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

	it("traverses nested patterns and builds the stack path", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const a = { id: "a", pattern: [b, d] };
		const leaves = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			leaves.push([...stack]);
		});
		expect(leaves).toEqual([
			[a, b, c],
			[a, d]
		]);
	});

	it("does not call onLeftNode for nodes with a pattern", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
	});

	it("calls enterNode and exitNode in the right order", () => {
		const b = { id: "b" };
		const c = { id: "c" };
		const a = { id: "a", pattern: [b] };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[a, c],
			stack => events.push(`leaf:${stack.map(s => s.id).join(".")}`),
			stack => events.push(`enter:${stack.map(s => s.id).join(".")}`),
			stack => events.push(`exit:${stack.map(s => s.id).join(".")}`)
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"leaf:a.b",
			"exit:a.b",
			"exit:a",
			"enter:c",
			"leaf:c",
			"exit:c"
		]);
	});

	it("works with only enterNode and exitNode provided", () => {
		const a = { id: "a", pattern: [{ id: "b" }] };
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			undefined,
			enterNode,
			exitNode
		);
		expect(enterNode).toHaveBeenCalledTimes(2);
		expect(exitNode).toHaveBeenCalledTimes(2);
	});

	it("leaves the provided stack empty after traversal", () => {
		const stack = [];
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties([a], jest.fn(), jest.fn(), jest.fn(), stack);
		expect(stack).toEqual([]);
	});

	it("preserves existing items in a provided stack", () => {
		const root = { id: "root" };
		const stack = [root];
		const a = { id: "a" };
		let captured;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				captured = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(captured).toEqual([root, a]);
		expect(stack).toEqual([root]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const a = { id: "a" };
		const instances = new Set();
		traverseDestructuringAssignmentProperties(
			[a],
			s => instances.add(s),
			s => instances.add(s),
			s => instances.add(s)
		);
		expect(instances.size).toBe(1);
	});

	it("treats an empty pattern as a non-leaf (no onLeftNode call)", () => {
		const a = { id: "a", pattern: new Set() };
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		traverseDestructuringAssignmentProperties([a], onLeftNode, enterNode);
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
	});

	it("supports Set iterables for properties", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const leaves = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), s => {
			leaves.push(s[s.length - 1]);
		});
		expect(leaves).toEqual([a, b]);
	});
});
