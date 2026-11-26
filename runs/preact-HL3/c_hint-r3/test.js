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
		let ran = false;
		startTransition(() => {
			ran = true;
		});
		expect(ran).toBe(true);
	});

	it('calls the callback with no arguments', () => {
		const cb = vi.fn();
		startTransition(cb);
		expect(cb).toHaveBeenCalledWith();
		expect(cb.mock.calls[0]).toHaveLength(0);
	});

	it('returns undefined, ignoring the callback return value', () => {
		const cb = vi.fn(() => 42);
		expect(startTransition(cb)).toBeUndefined();
		expect(cb).toHaveBeenCalledTimes(1);
	});

	it('propagates errors thrown by the callback', () => {
		const err = new Error('boom');
		expect(() =>
			startTransition(() => {
				throw err;
			})
		).toThrow(err);
	});

	it('runs side effects in order relative to surrounding code', () => {
		const order = [];
		order.push('before');
		startTransition(() => order.push('inside'));
		order.push('after');
		expect(order).toEqual(['before', 'inside', 'after']);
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

	it('throws a TypeError when the callback is not a function', () => {
		expect(() => startTransition(undefined)).toThrow(TypeError);
		expect(() => startTransition(null)).toThrow(TypeError);
	});

	it('does not pass extra arguments to the callback', () => {
		const cb = vi.fn();
		startTransition(cb, 1, 2, 3);
		expect(cb).toHaveBeenCalledWith();
	});
});
