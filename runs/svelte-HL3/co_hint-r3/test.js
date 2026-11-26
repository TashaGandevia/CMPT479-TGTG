import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js', () => ({
	visit_function: vi.fn()
}));

import { FunctionExpression } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/FunctionExpression.js';
import { visit_function } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js';

describe('FunctionExpression visitor', () => {
	beforeEach(() => {
		visit_function.mockReset();
	});

	it('delegates to visit_function with the node and context', () => {
		const node = { type: 'FunctionExpression', params: [], body: { type: 'BlockStatement', body: [] } };
		const context = { state: {}, visit: vi.fn(), next: vi.fn() };

		FunctionExpression(node, context);

		expect(visit_function).toHaveBeenCalledTimes(1);
		expect(visit_function).toHaveBeenCalledWith(node, context);
	});

	it('passes the exact same object references (no cloning)', () => {
		const node = { type: 'FunctionExpression' };
		const context = { state: { a: 1 } };

		FunctionExpression(node, context);

		const [passedNode, passedContext] = visit_function.mock.calls[0];
		expect(passedNode).toBe(node);
		expect(passedContext).toBe(context);
	});

	it('returns undefined even if visit_function returns a value', () => {
		visit_function.mockReturnValue('something');

		const result = FunctionExpression({ type: 'FunctionExpression' }, {});

		expect(result).toBeUndefined();
	});

	it('does not mutate the node or context itself', () => {
		const node = Object.freeze({ type: 'FunctionExpression', params: [] });
		const context = Object.freeze({ state: Object.freeze({}) });

		expect(() => FunctionExpression(node, context)).not.toThrow();
		expect(node).toEqual({ type: 'FunctionExpression', params: [] });
	});

	it('propagates errors thrown by visit_function', () => {
		const error = new Error('boom');
		visit_function.mockImplementation(() => {
			throw error;
		});

		expect(() => FunctionExpression({ type: 'FunctionExpression' }, {})).toThrow(error);
	});

	it('calls visit_function on every invocation', () => {
		const a = { type: 'FunctionExpression', id: 'a' };
		const b = { type: 'FunctionExpression', id: 'b' };
		const context = {};

		FunctionExpression(a, context);
		FunctionExpression(b, context);

		expect(visit_function).toHaveBeenCalledTimes(2);
		expect(visit_function).toHaveBeenNthCalledWith(1, a, context);
		expect(visit_function).toHaveBeenNthCalledWith(2, b, context);
	});
});
