import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js', () => ({
	visit_function: vi.fn()
}));

import { FunctionExpression } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/FunctionExpression.js';
import { visit_function } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js';

describe('FunctionExpression visitor', () => {
	beforeEach(() => {
		vi.mocked(visit_function).mockClear();
	});

	it('delegates to visit_function with the node and context', () => {
		const node = { type: 'FunctionExpression', params: [], body: { type: 'BlockStatement', body: [] } };
		const context = { next: vi.fn(), state: {}, path: [] };

		FunctionExpression(node, context);

		expect(visit_function).toHaveBeenCalledTimes(1);
		expect(visit_function).toHaveBeenCalledWith(node, context);
		const args = vi.mocked(visit_function).mock.calls[0];
		expect(args[0]).toBe(node);
		expect(args[1]).toBe(context);
	});

	it('returns undefined', () => {
		vi.mocked(visit_function).mockReturnValueOnce('something');
		const result = FunctionExpression({ type: 'FunctionExpression' }, {});
		expect(result).toBeUndefined();
	});

	it('propagates errors thrown by visit_function', () => {
		vi.mocked(visit_function).mockImplementationOnce(() => {
			throw new Error('boom');
		});
		expect(() => FunctionExpression({ type: 'FunctionExpression' }, {})).toThrow('boom');
	});

	it('calls visit_function on every invocation', () => {
		const a = { type: 'FunctionExpression', id: 'a' };
		const b = { type: 'FunctionExpression', id: 'b' };
		const ctx = {};

		FunctionExpression(a, ctx);
		FunctionExpression(b, ctx);

		expect(visit_function).toHaveBeenCalledTimes(2);
		expect(vi.mocked(visit_function).mock.calls[0][0]).toBe(a);
		expect(vi.mocked(visit_function).mock.calls[1][0]).toBe(b);
	});
});
