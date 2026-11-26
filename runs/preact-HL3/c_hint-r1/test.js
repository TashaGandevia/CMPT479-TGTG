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
		startTransition(() => order.push('cb'));
		order.push('after');
		expect(order).toEqual(['before', 'cb', 'after']);
	});

	it('calls the callback with no arguments', () => {
		const cb = vi.fn();
		startTransition(cb);
		expect(cb).toHaveBeenCalledWith();
		expect(cb.mock.calls[0].length).toBe(0);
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

	it('allows state-updating side effects inside the callback to run', () => {
		let value = 0;
		startTransition(() => {
			value = 5;
		});
		expect(value).toBe(5);
	});

	it('throws if no callback is provided', () => {
		expect(() => startTransition()).toThrow(TypeError);
	});
});
