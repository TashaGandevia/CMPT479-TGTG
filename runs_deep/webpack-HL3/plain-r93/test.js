const traverseDestructuringAssignmentProperties = require("../lib/util/traverseDestructuringAssignmentProperties");

describe("traverseDestructuringAssignmentProperties", () => {
	it("does nothing for an empty properties set", () => {
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(new Set(), onLeft, enter, exit);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).not.toHaveBeenCalled();
		expect(exit).not.toHaveBeenCalled();
	});

	it("calls onLeftNode for leaf properties with the stack", () => {
		const a = { id: "a" };
		const b = { id: "b" };
		const seen = [];
		traverseDestructuringAssignmentProperties(new Set([a, b]), stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a], [b]]);
	});

	it("works with arrays as properties", () => {
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties([a], stack => {
			seen.push(stack.slice());
		});
		expect(seen).toEqual([[a]]);
	});

	it("recurses into nested patterns and does not call onLeftNode for non-leaf", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: new Set([c]) };
		const a = { id: "a", pattern: new Set([b]) };
		const leafSeen = [];
		traverseDestructuringAssignmentProperties(new Set([a]), stack => {
			leafSeen.push(stack.map(p => p.id));
		});
		expect(leafSeen).toEqual([["a", "b", "c"]]);
	});

	it("calls enter and exit in the right order", () => {
		const c = { id: "c" };
		const b = { id: "b", pattern: new Set([c]) };
		const d = { id: "d" };
		const a = { id: "a", pattern: new Set([b, d]) };
		const events = [];
		traverseDestructuringAssignmentProperties(
			new Set([a]),
			stack => events.push("leaf:" + stack.map(p => p.id).join(".")),
			stack => events.push("enter:" + stack.map(p => p.id).join(".")),
			stack => events.push("exit:" + stack.map(p => p.id).join("."))
		);
		expect(events).toEqual([
			"enter:a",
			"enter:a.b",
			"enter:a.b.c",
			"leaf:a.b.c",
			"exit:a.b.c",
			"exit:a.b",
			"enter:a.d",
			"leaf:a.d",
			"exit:a.d",
			"exit:a"
		]);
	});

	it("leaves the stack empty after traversal", () => {
		const stack = [];
		const b = { id: "b" };
		const a = { id: "a", pattern: new Set([b]) };
		traverseDestructuringAssignmentProperties(
			new Set([a]),
			undefined,
			undefined,
			undefined,
			stack
		);
		expect(stack).toEqual([]);
	});

	it("works when all callbacks are omitted", () => {
		const b = { id: "b" };
		const a = { id: "a", pattern: new Set([b]) };
		expect(() =>
			traverseDestructuringAssignmentProperties(new Set([a]))
		).not.toThrow();
	});

	it("works with only enterNode provided", () => {
		const a = { id: "a" };
		const enter = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set([a]),
			undefined,
			enter
		);
		expect(enter).toHaveBeenCalledTimes(1);
	});

	it("works with only exitNode provided", () => {
		const a = { id: "a" };
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set([a]),
			undefined,
			undefined,
			exit
		);
		expect(exit).toHaveBeenCalledTimes(1);
	});

	it("uses the provided initial stack as a prefix", () => {
		const root = { id: "root" };
		const a = { id: "a" };
		const seen = [];
		traverseDestructuringAssignmentProperties(
			new Set([a]),
			stack => seen.push(stack.map(p => p.id)),
			undefined,
			undefined,
			[root]
		);
		expect(seen).toEqual([["root", "a"]]);
	});

	it("passes the same stack array instance to callbacks", () => {
		const a = { id: "a" };
		const instances = new Set();
		traverseDestructuringAssignmentProperties(
			new Set([a]),
			s => instances.add(s),
			s => instances.add(s),
			s => instances.add(s)
		);
		expect(instances.size).toBe(1);
	});

	it("treats property with empty pattern as non-leaf when pattern is truthy", () => {
		const a = { id: "a", pattern: new Set() };
		const onLeft = jest.fn();
		const enter = jest.fn();
		const exit = jest.fn();
		traverseDestructuringAssignmentProperties(
			new Set([a]),
			onLeft,
			enter,
			exit
		);
		expect(onLeft).not.toHaveBeenCalled();
		expect(enter).toHaveBeenCalledTimes(1);
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
