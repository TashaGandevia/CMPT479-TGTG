import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js', () => ({
	visit_function: vi.fn()
}));

import { FunctionExpression } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/FunctionExpression.js';
import { visit_function } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js';

describe('FunctionExpression', () => {
	beforeEach(() => {
		vi.mocked(visit_function).mockReset();
	});

	it('delegates to visit_function with node and context', () => {
		const node = { type: 'FunctionExpression', params: [], body: { type: 'BlockStatement', body: [] } };
		const context = { state: {}, visit: vi.fn(), next: vi.fn() };

		FunctionExpression(node, context);

		expect(visit_function).toHaveBeenCalledTimes(1);
		expect(visit_function).toHaveBeenCalledWith(node, context);
	});

	it('passes the exact same object references', () => {
		const node = { type: 'FunctionExpression' };
		const context = { path: [] };

		FunctionExpression(node, context);

		const args = vi.mocked(visit_function).mock.calls[0];
		expect(args[0]).toBe(node);
		expect(args[1]).toBe(context);
		expect(args).toHaveLength(2);
	});

	it('returns undefined even if visit_function returns a value', () => {
		vi.mocked(visit_function).mockReturnValue('something');

		const result = FunctionExpression({ type: 'FunctionExpression' }, {});

		expect(result).toBeUndefined();
	});

	it('does not mutate node or context', () => {
		const node = { type: 'FunctionExpression', params: [] };
		const context = { state: { a: 1 } };
		const nodeCopy = structuredClone(node);
		const contextCopy = structuredClone(context);

		FunctionExpression(node, context);

		expect(node).toEqual(nodeCopy);
		expect(context).toEqual(contextCopy);
	});

	it('propagates errors thrown by visit_function', () => {
		vi.mocked(visit_function).mockImplementation(() => {
			throw new Error('boom');
		});

		expect(() => FunctionExpression({}, {})).toThrow('boom');
	});

	it('calls visit_function on each invocation', () => {
		const a = { id: 'a' };
		const b = { id: 'b' };
		const ctx = {};

		FunctionExpression(a, ctx);
		FunctionExpression(b, ctx);

		expect(visit_function).toHaveBeenCalledTimes(2);
		expect(visit_function).toHaveBeenNthCalledWith(1, a, ctx);
		expect(visit_function).toHaveBeenNthCalledWith(2, b, ctx);
	});
});
