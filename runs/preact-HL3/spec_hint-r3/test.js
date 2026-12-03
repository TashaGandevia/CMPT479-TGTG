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

	it('returns undefined even if the callback returns a value', () => {
		expect(startTransition(() => 42)).toBeUndefined();
		expect(startTransition(() => {})).toBeUndefined();
	});

	it('applies side effects made by the callback', () => {
		const state = { count: 0 };
		startTransition(() => {
			state.count += 1;
		});
		expect(state.count).toBe(1);
	});

	it('propagates errors thrown by the callback', () => {
		const err = new Error('boom');
		expect(() =>
			startTransition(() => {
				throw err;
			})
		).toThrow(err);
	});

	it('throws a TypeError if the callback is not a function', () => {
		expect(() => startTransition(undefined)).toThrow(TypeError);
		expect(() => startTransition(null)).toThrow(TypeError);
	});

	it('supports nested transitions', () => {
		const calls = [];
		startTransition(() => {
			calls.push('outer-start');
			startTransition(() => calls.push('inner'));
			calls.push('outer-end');
		});
		expect(calls).toEqual(['outer-start', 'inner', 'outer-end']);
	});
});
