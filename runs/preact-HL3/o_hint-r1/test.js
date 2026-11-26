import { describe, it, expect, vi } from 'vitest';

vi.mock('preact/hooks', () => ({
	useState: vi.fn(),
	useLayoutEffect: vi.fn(),
	useEffect: vi.fn()
}));

import { startTransition } from '../compat/src/hooks.js';

describe('startTransition', () => {
	it('invokes the callback exactly once', () => {
		const cb = vi.fn();
		startTransition(cb);
		expect(cb).toHaveBeenCalledTimes(1);
	});

	it('invokes the callback synchronously', () => {
		const order = [];
		order.push('before');
		startTransition(() => order.push('inside'));
		order.push('after');
		expect(order).toEqual(['before', 'inside', 'after']);
	});

	it('calls the callback with no arguments', () => {
		const cb = vi.fn();
		startTransition(cb);
		expect(cb).toHaveBeenCalledWith();
		expect(cb.mock.calls[0].length).toBe(0);
	});

	it('returns undefined regardless of the callback return value', () => {
		expect(startTransition(() => 42)).toBeUndefined();
		expect(startTransition(() => {})).toBeUndefined();
	});

	it('lets the callback mutate outside state', () => {
		let value = 0;
		startTransition(() => {
			value = 5;
		});
		expect(value).toBe(5);
	});

	it('runs nested transitions in order', () => {
		const order = [];
		startTransition(() => {
			order.push(1);
			startTransition(() => order.push(2));
			order.push(3);
		});
		expect(order).toEqual([1, 2, 3]);
	});

	it('propagates errors thrown by the callback', () => {
		const err = new Error('boom');
		expect(() =>
			startTransition(() => {
				throw err;
			})
		).toThrow(err);
	});

	it('throws a TypeError when the callback is not a function', () => {
		expect(() => startTransition(undefined)).toThrow(TypeError);
		expect(() => startTransition(null)).toThrow(TypeError);
		expect(() => startTransition(123)).toThrow(TypeError);
	});

	it('can be called multiple times, each invoking its callback', () => {
		const cb = vi.fn();
		startTransition(cb);
		startTransition(cb);
		startTransition(cb);
		expect(cb).toHaveBeenCalledTimes(3);
	});

	it('does not await a promise returned by the callback', () => {
		let resolved = false;
		const result = startTransition(() =>
			Promise.resolve().then(() => {
				resolved = true;
			})
		);
		expect(result).toBeUndefined();
		expect(resolved).toBe(false);
	});
});
