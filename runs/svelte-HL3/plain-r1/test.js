import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js', () => ({
	visit_function: vi.fn()
}));

import { FunctionExpression } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/FunctionExpression.js';
import { visit_function } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js';

describe('FunctionExpression visitor', () => {
	beforeEach(() => {
		vi.mocked(visit_function).mockReset();
	});

	it('delegates to visit_function with the node and context', () => {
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
		expect(args.length).toBe(2);
	});

	it('returns undefined regardless of visit_function result', () => {
		vi.mocked(visit_function).mockReturnValue('something');

		const result = FunctionExpression({ type: 'FunctionExpression' }, {});

		expect(result).toBeUndefined();
	});

	it('propagates errors thrown by visit_function', () => {
		vi.mocked(visit_function).mockImplementation(() => {
			throw new Error('boom');
		});

		expect(() => FunctionExpression({ type: 'FunctionExpression' }, {})).toThrow('boom');
	});

	it('calls visit_function once per invocation', () => {
		const ctx = {};
		FunctionExpression({ id: 1 }, ctx);
		FunctionExpression({ id: 2 }, ctx);

		expect(visit_function).toHaveBeenCalledTimes(2);
		expect(vi.mocked(visit_function).mock.calls[0][0]).toEqual({ id: 1 });
		expect(vi.mocked(visit_function).mock.calls[1][0]).toEqual({ id: 2 });
	});
});
