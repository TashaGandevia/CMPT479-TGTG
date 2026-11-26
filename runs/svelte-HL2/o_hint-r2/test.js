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
		const node = { type: 'ArrowFunctionExpression', params: [], body: {} };
		const context = { state: {}, next: vi.fn(), visit: vi.fn() };

		ArrowFunctionExpression(node, context);

		expect(visit_function).toHaveBeenCalledTimes(1);
		expect(visit_function).toHaveBeenCalledWith(node, context);
	});

	it('passes the exact same object references (no copying)', () => {
		const node = { type: 'ArrowFunctionExpression' };
		const context = {};

		ArrowFunctionExpression(node, context);

		expect(visit_function.mock.calls[0][0]).toBe(node);
		expect(visit_function.mock.calls[0][1]).toBe(context);
	});

	it('returns undefined regardless of what visit_function returns', () => {
		visit_function.mockReturnValueOnce('something');

		const result = ArrowFunctionExpression({}, {});

		expect(result).toBeUndefined();
	});

	it('propagates errors thrown by visit_function', () => {
		visit_function.mockImplementationOnce(() => {
			throw new Error('boom');
		});

		expect(() => ArrowFunctionExpression({}, {})).toThrow('boom');
	});

	it('calls visit_function once per invocation', () => {
		const a = { id: 1 };
		const b = { id: 2 };
		const ctx = {};

		ArrowFunctionExpression(a, ctx);
		ArrowFunctionExpression(b, ctx);

		expect(visit_function).toHaveBeenCalledTimes(2);
		expect(visit_function).toHaveBeenNthCalledWith(1, a, ctx);
		expect(visit_function).toHaveBeenNthCalledWith(2, b, ctx);
	});
});
