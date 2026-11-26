import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js', () => ({
	visit_function: vi.fn()
}));

import { ArrowFunctionExpression } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/ArrowFunctionExpression.js';
import { visit_function } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js';

describe('ArrowFunctionExpression visitor', () => {
	beforeEach(() => {
		visit_function.mockClear();
		visit_function.mockReset();
	});

	it('delegates to visit_function with the node and context', () => {
		const node = { type: 'ArrowFunctionExpression', params: [], body: { type: 'BlockStatement', body: [] } };
		const context = { state: {}, visit: vi.fn(), next: vi.fn() };

		ArrowFunctionExpression(node, context);

		expect(visit_function).toHaveBeenCalledTimes(1);
		expect(visit_function).toHaveBeenCalledWith(node, context);
		expect(visit_function.mock.calls[0][0]).toBe(node);
		expect(visit_function.mock.calls[0][1]).toBe(context);
	});

	it('returns undefined regardless of what visit_function returns', () => {
		visit_function.mockReturnValue('something');
		const result = ArrowFunctionExpression({ type: 'ArrowFunctionExpression' }, {});
		expect(result).toBeUndefined();
	});

	it('propagates errors thrown by visit_function', () => {
		visit_function.mockImplementation(() => {
			throw new Error('boom');
		});
		expect(() => ArrowFunctionExpression({}, {})).toThrow('boom');
	});

	it('does not call anything on the context itself', () => {
		const context = { visit: vi.fn(), next: vi.fn(), error: vi.fn() };
		ArrowFunctionExpression({ type: 'ArrowFunctionExpression' }, context);
		expect(context.visit).not.toHaveBeenCalled();
		expect(context.next).not.toHaveBeenCalled();
		expect(context.error).not.toHaveBeenCalled();
	});

	it('calls visit_function once per invocation', () => {
		const a = { id: 'a' };
		const b = { id: 'b' };
		const ctx = {};
		ArrowFunctionExpression(a, ctx);
		ArrowFunctionExpression(b, ctx);
		expect(visit_function).toHaveBeenCalledTimes(2);
		expect(visit_function).toHaveBeenNthCalledWith(1, a, ctx);
		expect(visit_function).toHaveBeenNthCalledWith(2, b, ctx);
	});
});
