import { describe, it, expect, vi } from 'vitest';

vi.mock('../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js', () => ({
	visit_function: vi.fn()
}));

import { FunctionExpression } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/FunctionExpression.js';
import { visit_function } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js';

describe('FunctionExpression', () => {
	it('delegates to visit_function with node and context', () => {
		visit_function.mockClear();
		const node = { type: 'FunctionExpression', params: [], body: { type: 'BlockStatement', body: [] } };
		const context = { state: {}, visit: vi.fn(), next: vi.fn() };

		FunctionExpression(node, context);

		expect(visit_function).toHaveBeenCalledTimes(1);
		expect(visit_function).toHaveBeenCalledWith(node, context);
	});

	it('passes the exact same object references', () => {
		visit_function.mockClear();
		const node = { type: 'FunctionExpression' };
		const context = { path: [] };

		FunctionExpression(node, context);

		expect(visit_function.mock.calls[0][0]).toBe(node);
		expect(visit_function.mock.calls[0][1]).toBe(context);
	});

	it('returns undefined even if visit_function returns a value', () => {
		visit_function.mockClear();
		visit_function.mockReturnValueOnce('something');

		const result = FunctionExpression({}, {});

		expect(result).toBeUndefined();
	});

	it('propagates errors thrown by visit_function', () => {
		visit_function.mockClear();
		visit_function.mockImplementationOnce(() => {
			throw new Error('boom');
		});

		expect(() => FunctionExpression({}, {})).toThrow('boom');
	});
});
