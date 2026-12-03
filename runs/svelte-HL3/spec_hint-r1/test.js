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

	it('delegates to visit_function with the node and context', () => {
		const node = { type: 'FunctionExpression', params: [], body: { type: 'BlockStatement', body: [] } };
		const context = { state: {}, visit: vi.fn(), next: vi.fn() };

		FunctionExpression(node, context);

		expect(visit_function).toHaveBeenCalledTimes(1);
		expect(visit_function).toHaveBeenCalledWith(node, context);
		expect(vi.mocked(visit_function).mock.calls[0][0]).toBe(node);
		expect(vi.mocked(visit_function).mock.calls[0][1]).toBe(context);
	});

	it('returns undefined even if visit_function returns a value', () => {
		vi.mocked(visit_function).mockReturnValue('something');
		const result = FunctionExpression({ type: 'FunctionExpression' }, {});
		expect(result).toBeUndefined();
	});

	it('does not modify the node or context', () => {
		const node = { type: 'FunctionExpression', id: null, params: [] };
		const context = { state: { a: 1 }, path: [] };
		const nodeCopy = structuredClone(node);
		const contextCopy = structuredClone(context);

		FunctionExpression(node, context);

		expect(node).toEqual(nodeCopy);
		expect(context).toEqual(contextCopy);
	});

	it('propagates errors thrown by visit_function', () => {
		const error = new Error('boom');
		vi.mocked(visit_function).mockImplementation(() => {
			throw error;
		});

		expect(() => FunctionExpression({}, {})).toThrow(error);
	});

	it('calls visit_function once per invocation', () => {
		const a = { type: 'FunctionExpression', name: 'a' };
		const b = { type: 'FunctionExpression', name: 'b' };
		const context = {};

		FunctionExpression(a, context);
		FunctionExpression(b, context);

		expect(visit_function).toHaveBeenCalledTimes(2);
		expect(visit_function).toHaveBeenNthCalledWith(1, a, context);
		expect(visit_function).toHaveBeenNthCalledWith(2, b, context);
	});
});
