import { describe, it, expect, vi } from 'vitest';

vi.mock('preact/hooks', () => ({
	useState: vi.fn(),
	useLayoutEffect: vi.fn(),
	useEffect: vi.fn()
}));

const { startTransition } = await import('../compat/src/hooks.js');

describe('startTransition', () => {
	it('calls the callback exactly once', () => {
		const cb = vi.fn();
		startTransition(cb);
		expect(cb).toHaveBeenCalledTimes(1);
	});

	it('calls the callback synchronously', () => {
		let called = false;
		startTransition(() => {
			called = true;
		});
		expect(called).toBe(true);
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

	it('runs side effects of the callback in order', () => {
		const order = [];
		order.push('before');
		startTransition(() => order.push('inside'));
		order.push('after');
		expect(order).toEqual(['before', 'inside', 'after']);
	});

	it('propagates errors thrown by the callback', () => {
		const err = new Error('boom');
		expect(() =>
			startTransition(() => {
				throw err;
			})
		).toThrow(err);
	});

	it('throws when callback is not a function', () => {
		expect(() => startTransition(undefined)).toThrow(TypeError);
		expect(() => startTransition(null)).toThrow(TypeError);
	});

	it('supports nested startTransition calls', () => {
		const inner = vi.fn();
		const outer = vi.fn(() => startTransition(inner));
		startTransition(outer);
		expect(outer).toHaveBeenCalledTimes(1);
		expect(inner).toHaveBeenCalledTimes(1);
	});
});
