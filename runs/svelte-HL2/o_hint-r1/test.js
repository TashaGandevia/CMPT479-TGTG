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

	it('delegates to visit_function exactly once', () => {
		const node = { type: 'ArrowFunctionExpression', params: [], body: {} };
		const context = { state: {}, visit: vi.fn(), next: vi.fn() };

		ArrowFunctionExpression(node, context);

		expect(visit_function).toHaveBeenCalledTimes(1);
	});

	it('passes the same node and context references through', () => {
		const node = { type: 'ArrowFunctionExpression', params: [], body: {} };
		const context = { state: {}, visit: vi.fn(), next: vi.fn() };

		ArrowFunctionExpression(node, context);

		expect(visit_function).toHaveBeenCalledWith(node, context);
		expect(visit_function.mock.calls[0][0]).toBe(node);
		expect(visit_function.mock.calls[0][1]).toBe(context);
	});

	it('returns undefined regardless of what visit_function returns', () => {
		visit_function.mockReturnValue('something');
		const result = ArrowFunctionExpression({ type: 'ArrowFunctionExpression' }, {});
		expect(result).toBeUndefined();
	});

	it('does not mutate the node or call context methods itself', () => {
		const node = { type: 'ArrowFunctionExpression', params: [{ type: 'Identifier', name: 'a' }] };
		const snapshot = JSON.parse(JSON.stringify(node));
		const context = { state: {}, visit: vi.fn(), next: vi.fn() };

		ArrowFunctionExpression(node, context);

		expect(node).toEqual(snapshot);
		expect(context.visit).not.toHaveBeenCalled();
		expect(context.next).not.toHaveBeenCalled();
	});

	it('propagates errors thrown by visit_function', () => {
		visit_function.mockImplementation(() => {
			throw new Error('boom');
		});

		expect(() => ArrowFunctionExpression({}, {})).toThrow('boom');
	});

	it('calls visit_function on each invocation with the respective arguments', () => {
		const n1 = { id: 1 };
		const c1 = { id: 'c1' };
		const n2 = { id: 2 };
		const c2 = { id: 'c2' };

		ArrowFunctionExpression(n1, c1);
		ArrowFunctionExpression(n2, c2);

		expect(visit_function).toHaveBeenCalledTimes(2);
		expect(visit_function).toHaveBeenNthCalledWith(1, n1, c1);
		expect(visit_function).toHaveBeenNthCalledWith(2, n2, c2);
	});
});
