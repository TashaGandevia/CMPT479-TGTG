import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js', () => ({
	visit_function: vi.fn()
}));

import { ArrowFunctionExpression } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/ArrowFunctionExpression.js';
import { visit_function } from '../packages/svelte/src/compiler/phases/2-analyze/visitors/shared/function.js';

describe('ArrowFunctionExpression visitor', () => {
	beforeEach(() => {
		visit_function.mockReset();
	});

	it('delegates to visit_function with node and context', () => {
		const node = { type: 'ArrowFunctionExpression', params: [], body: {} };
		const context = { state: {}, visit: vi.fn(), next: vi.fn() };

		ArrowFunctionExpression(node, context);

		expect(visit_function).toHaveBeenCalledTimes(1);
		expect(visit_function).toHaveBeenCalledWith(node, context);
	});

	it('passes the exact same object references', () => {
		const node = { type: 'ArrowFunctionExpression' };
		const context = { path: [] };

		ArrowFunctionExpression(node, context);

		expect(visit_function.mock.calls[0][0]).toBe(node);
		expect(visit_function.mock.calls[0][1]).toBe(context);
	});

	it('returns undefined even if visit_function returns a value', () => {
		visit_function.mockReturnValue('something');
		const result = ArrowFunctionExpression({}, {});
		expect(result).toBeUndefined();
	});

	it('does not mutate node or context', () => {
		const node = { type: 'ArrowFunctionExpression', params: [] };
		const context = { state: { a: 1 } };
		const nodeCopy = JSON.parse(JSON.stringify(node));
		const contextCopy = JSON.parse(JSON.stringify(context));

		ArrowFunctionExpression(node, context);

		expect(node).toEqual(nodeCopy);
		expect(context).toEqual(contextCopy);
	});

	it('propagates errors thrown by visit_function', () => {
		visit_function.mockImplementation(() => {
			throw new Error('boom');
		});

		expect(() => ArrowFunctionExpression({}, {})).toThrow('boom');
	});

	it('calls visit_function each time it is invoked', () => {
		ArrowFunctionExpression({ id: 1 }, { c: 1 });
		ArrowFunctionExpression({ id: 2 }, { c: 2 });

		expect(visit_function).toHaveBeenCalledTimes(2);
		expect(visit_function).toHaveBeenNthCalledWith(1, { id: 1 }, { c: 1 });
		expect(visit_function).toHaveBeenNthCalledWith(2, { id: 2 }, { c: 2 });
	});
});
