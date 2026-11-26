import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock(
	'../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js',
	() => ({
		visit_function: vi.fn()
	})
);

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
		expect(visit_function.mock.calls[0][0]).toBe(node);
		expect(visit_function.mock.calls[0][1]).toBe(context);
	});

	it('returns undefined even if visit_function returns a value', () => {
		visit_function.mockReturnValue('something');
		const result = FunctionExpression({ type: 'FunctionExpression' }, {});
		expect(result).toBeUndefined();
	});

	it('does not touch the context itself', () => {
		const context = { state: {}, visit: vi.fn(), next: vi.fn() };
		FunctionExpression({ type: 'FunctionExpression' }, context);
		expect(context.visit).not.toHaveBeenCalled();
		expect(context.next).not.toHaveBeenCalled();
	});

	it('propagates errors thrown by visit_function', () => {
		visit_function.mockImplementation(() => {
			throw new Error('boom');
		});
		expect(() => FunctionExpression({ type: 'FunctionExpression' }, {})).toThrow('boom');
	});

	it('calls visit_function each time it is invoked', () => {
		const a = { type: 'FunctionExpression', id: 'a' };
		const b = { type: 'FunctionExpression', id: 'b' };
		const ctx = {};

		FunctionExpression(a, ctx);
		FunctionExpression(b, ctx);

		expect(visit_function).toHaveBeenCalledTimes(2);
		expect(visit_function).toHaveBeenNthCalledWith(1, a, ctx);
		expect(visit_function).toHaveBeenNthCalledWith(2, b, ctx);
	});
});
