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

	it('returns undefined even if the callback returns a value', () => {
		expect(startTransition(() => 42)).toBeUndefined();
		expect(startTransition(() => {})).toBeUndefined();
	});

	it('applies side effects made by the callback', () => {
		let state = 0;
		startTransition(() => {
			state = 5;
		});
		expect(state).toBe(5);
	});

	it('propagates errors thrown by the callback', () => {
		const err = new Error('boom');
		expect(() =>
			startTransition(() => {
				throw err;
			})
		).toThrow(err);
	});

	it('throws a TypeError if callback is not a function', () => {
		expect(() => startTransition(undefined)).toThrow(TypeError);
		expect(() => startTransition(null)).toThrow(TypeError);
		expect(() => startTransition(123)).toThrow(TypeError);
	});

	it('supports nested transitions in order', () => {
		const order = [];
		startTransition(() => {
			order.push('outer-start');
			startTransition(() => order.push('inner'));
			order.push('outer-end');
		});
		expect(order).toEqual(['outer-start', 'inner', 'outer-end']);
	});

	it('can be called multiple times, each invoking its callback', () => {
		const a = vi.fn();
		const b = vi.fn();
		startTransition(a);
		startTransition(b);
		startTransition(a);
		expect(a).toHaveBeenCalledTimes(2);
		expect(b).toHaveBeenCalledTimes(1);
	});

	it('calls the callback without a bound this value', () => {
		let self = 'unset';
		startTransition(function () {
			self = this;
		});
		// In ESM (strict mode) `this` is undefined for a plain call
		expect(self).toBeUndefined();
	});
});
