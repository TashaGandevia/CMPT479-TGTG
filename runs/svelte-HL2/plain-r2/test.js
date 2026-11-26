import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js', () => ({
	visit_function: vi.fn()
}));

import { ArrowFunctionExpression } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/ArrowFunctionExpression.js';
import { visit_function } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js';

describe('ArrowFunctionExpression visitor', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('delegates to visit_function with the node and context', () => {
		const node = { type: 'ArrowFunctionExpression', params: [], body: { type: 'BlockStatement', body: [] } };
		const context = { state: {}, visit: vi.fn(), next: vi.fn() };

		ArrowFunctionExpression(node, context);

		expect(visit_function).toHaveBeenCalledTimes(1);
		expect(visit_function).toHaveBeenCalledWith(node, context);
	});

	it('passes the exact same object references', () => {
		const node = { type: 'ArrowFunctionExpression' };
		const context = { state: {} };

		ArrowFunctionExpression(node, context);

		expect(visit_function.mock.calls[0][0]).toBe(node);
		expect(visit_function.mock.calls[0][1]).toBe(context);
	});

	it('returns undefined regardless of what visit_function returns', () => {
		visit_function.mockReturnValueOnce('something');

		const result = ArrowFunctionExpression({ type: 'ArrowFunctionExpression' }, {});

		expect(result).toBeUndefined();
	});

	it('propagates errors thrown by visit_function', () => {
		visit_function.mockImplementationOnce(() => {
			throw new Error('boom');
		});

		expect(() => ArrowFunctionExpression({ type: 'ArrowFunctionExpression' }, {})).toThrow('boom');
	});

	it('calls visit_function once per invocation', () => {
		const a = { type: 'ArrowFunctionExpression', id: 'a' };
		const b = { type: 'ArrowFunctionExpression', id: 'b' };
		const context = {};

		ArrowFunctionExpression(a, context);
		ArrowFunctionExpression(b, context);

		expect(visit_function).toHaveBeenCalledTimes(2);
		expect(visit_function).toHaveBeenNthCalledWith(1, a, context);
		expect(visit_function).toHaveBeenNthCalledWith(2, b, context);
	});
});
