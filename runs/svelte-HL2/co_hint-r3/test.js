import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js', () => ({
	visit_function: vi.fn()
}));

import { ArrowFunctionExpression } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/ArrowFunctionExpression.js';
import { visit_function } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js';

describe('ArrowFunctionExpression visitor', () => {
	beforeEach(() => {
		visit_function.mockClear();
	});

	it('delegates to visit_function with the node and context', () => {
		const node = { type: 'ArrowFunctionExpression', params: [], body: { type: 'Literal' } };
		const context = { state: {}, next: vi.fn() };

		ArrowFunctionExpression(node, context);

		expect(visit_function).toHaveBeenCalledTimes(1);
		expect(visit_function).toHaveBeenCalledWith(node, context);
		expect(visit_function.mock.calls[0][0]).toBe(node);
		expect(visit_function.mock.calls[0][1]).toBe(context);
	});

	it('returns undefined', () => {
		visit_function.mockReturnValueOnce('something');
		const result = ArrowFunctionExpression({}, {});
		expect(result).toBeUndefined();
	});

	it('calls visit_function once per invocation', () => {
		const a = { id: 'a' };
		const b = { id: 'b' };
		const ctx = {};

		ArrowFunctionExpression(a, ctx);
		ArrowFunctionExpression(b, ctx);

		expect(visit_function).toHaveBeenCalledTimes(2);
		expect(visit_function.mock.calls[0][0]).toBe(a);
		expect(visit_function.mock.calls[1][0]).toBe(b);
	});

	it('propagates errors thrown by visit_function', () => {
		visit_function.mockImplementationOnce(() => {
			throw new Error('boom');
		});
		expect(() => ArrowFunctionExpression({}, {})).toThrow('boom');
	});
});
