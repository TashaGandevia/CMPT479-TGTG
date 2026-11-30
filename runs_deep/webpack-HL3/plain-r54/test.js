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

	it("does not throw when no callbacks are given", () => {
		const props = [{ id: "a" }, { id: "b", pattern: [{ id: "c" }] }];
		expect(() =>
			traverseDestructuringAssignmentProperties(props)
		).not.toThrow();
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

	it("recurses into patterns and does not call onLeftNode for non-leaf nodes", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const a = { id: "a", pattern: [b] };
		const seen = [];
		const onLeftNode = jest.fn(stack => {
			seen.push([...stack]);
		});
		traverseDestructuringAssignmentProperties([a], onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
		expect(seen).toEqual([[a, b, c]]);
	});

	it("calls enterNode and exitNode in the correct order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: [c] };
		const d = { id: "d" };
		const events = [];
		traverseDestructuringAssignmentProperties(
			[b, d],
			stack => events.push(`leaf:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`enter:${stack.map(p => p.id).join(".")}`),
			stack => events.push(`exit:${stack.map(p => p.id).join(".")}`)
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

	it("works with Set patterns", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: new Set([c]) };
		const onLeftNode = jest.fn();
		traverseDestructuringAssignmentProperties(new Set([b]), onLeftNode);
		expect(onLeftNode).toHaveBeenCalledTimes(1);
	});

	it("uses the provided stack and leaves it as it was after completion", () => {
		const pre = { id: "pre" };
		const stack = [pre];
		const a = { id: "a" };
		let during;
		traverseDestructuringAssignmentProperties(
			[a],
			s => {
				during = [...s];
			},
			undefined,
			undefined,
			stack
		);
		expect(during).toEqual([pre, a]);
		expect(stack).toEqual([pre]);
	});

	it("passes the same stack array instance to all callbacks", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: [b] };
		const stacks = new Set();
		const record = s => stacks.add(s);
		traverseDestructuringAssignmentProperties([a], record, record, record);
		expect(stacks.size).toBe(1);
	});

	it("empties the stack after traversal", () => {
		let ref;
		const a = { id: "a", pattern: [{ id: "b" }] };
		traverseDestructuringAssignmentProperties([a], s => {
			ref = s;
		});
		expect(ref).toEqual([]);
	});

	it("treats a property with an empty pattern as a non-leaf", () => {
		const a = { id: "a", pattern: [] };
		const onLeftNode = jest.fn();
		const enterNode = jest.fn();
		const exitNode = jest.fn();
		traverseDestructuringAssignmentProperties(
			[a],
			onLeftNode,
			enterNode,
			exitNode
		);
		// empty array is truthy so it recurses and never calls onLeftNode
		expect(onLeftNode).not.toHaveBeenCalled();
		expect(enterNode).toHaveBeenCalledTimes(1);
		expect(exitNode).toHaveBeenCalledTimes(1);
	});
});
