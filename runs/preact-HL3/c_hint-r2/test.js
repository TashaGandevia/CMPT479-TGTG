import { describe, it, expect, vi } from 'vitest';

vi.mock('preact/hooks', () => ({
	useState: vi.fn(),
	useLayoutEffect: vi.fn(),
	useEffect: vi.fn()
}));

import { startTransition } from '../compat/src/hooks.js';

describe('startTransition', () => {
	it('calls the callback exactly once', () => {
		const cb = vi.fn();
		startTransition(cb);
		expect(cb).toHaveBeenCalledTimes(1);
	});

	it('calls the callback synchronously', () => {
		const order = [];
		startTransition(() => order.push('cb'));
		order.push('after');
		expect(order).toEqual(['cb', 'after']);
	});

	it('calls the callback with no arguments', () => {
		const cb = vi.fn();
		startTransition(cb);
		expect(cb).toHaveBeenCalledWith();
		expect(cb.mock.calls[0]).toHaveLength(0);
	});

	it('returns undefined even if the callback returns a value', () => {
		const result = startTransition(() => 42);
		expect(result).toBeUndefined();
	});

	it('propagates errors thrown by the callback', () => {
		const err = new Error('boom');
		expect(() =>
			startTransition(() => {
				throw err;
			})
		).toThrow(err);
	});

	it('runs side effects performed in the callback', () => {
		let value = 0;
		startTransition(() => {
			value = 5;
		});
		expect(value).toBe(5);
	});

	it('supports nested transitions', () => {
		const order = [];
		startTransition(() => {
			order.push('outer-start');
			startTransition(() => order.push('inner'));
			order.push('outer-end');
		});
		expect(order).toEqual(['outer-start', 'inner', 'outer-end']);
	});

	it('throws when callback is not a function', () => {
		expect(() => startTransition(undefined)).toThrow(TypeError);
		expect(() => startTransition(null)).toThrow(TypeError);
	});
});
