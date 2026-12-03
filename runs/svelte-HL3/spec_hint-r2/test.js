import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js', () => ({
	visit_function: vi.fn()
}));

import { FunctionExpression } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/FunctionExpression.js';
import { visit_function } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js';

describe('FunctionExpression', () => {
	beforeEach(() => {
		visit_function.mockClear();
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

	it('does not mutate the node or context', () => {
		const node = { type: 'FunctionExpression', params: [] };
		const context = { state: { a: 1 } };
		const nodeCopy = JSON.parse(JSON.stringify(node));
		const contextCopy = JSON.parse(JSON.stringify(context));

		FunctionExpression(node, context);

		expect(node).toEqual(nodeCopy);
		expect(context).toEqual(contextCopy);
	});

	it('propagates errors thrown by visit_function', () => {
		visit_function.mockImplementation(() => {
			throw new Error('boom');
		});
		expect(() => FunctionExpression({}, {})).toThrow('boom');
	});

	it('calls visit_function once per invocation', () => {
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
