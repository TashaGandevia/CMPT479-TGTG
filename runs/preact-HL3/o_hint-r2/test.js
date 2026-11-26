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
		expect(cb.mock.calls[0]).toHaveLength(0);
	});

	it('returns undefined regardless of the callback return value', () => {
		expect(startTransition(() => 42)).toBeUndefined();
		expect(startTransition(() => {})).toBeUndefined();
	});

	it('applies side effects made by the callback immediately', () => {
		let value = 0;
		startTransition(() => {
			value = 5;
		});
		expect(value).toBe(5);
	});

	it('propagates errors thrown by the callback', () => {
		const err = new Error('boom');
		expect(() =>
			startTransition(() => {
				throw err;
			})
		).toThrow(err);
	});

	it('throws a TypeError if no callback is given', () => {
		expect(() => startTransition()).toThrow(TypeError);
	});

	it('supports nested transitions in order', () => {
		const calls = [];
		startTransition(() => {
			calls.push('outer-start');
			startTransition(() => calls.push('inner'));
			calls.push('outer-end');
		});
		expect(calls).toEqual(['outer-start', 'inner', 'outer-end']);
	});

	it('can be called multiple times, running the callback each time', () => {
		const cb = vi.fn();
		startTransition(cb);
		startTransition(cb);
		startTransition(cb);
		expect(cb).toHaveBeenCalledTimes(3);
	});
});
