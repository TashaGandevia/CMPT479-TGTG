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
		const result = startTransition(() => 42);
		expect(result).toBeUndefined();
	});

	it('returns undefined for a callback that returns nothing', () => {
		expect(startTransition(() => {})).toBeUndefined();
	});

	it('lets side effects of the callback happen', () => {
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

	it('throws a TypeError if callback is not a function', () => {
		expect(() => startTransition(undefined)).toThrow(TypeError);
		expect(() => startTransition(null)).toThrow(TypeError);
		expect(() => startTransition(123)).toThrow(TypeError);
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

	it('does not await async callbacks', () => {
		let resolved = false;
		const result = startTransition(async () => {
			await Promise.resolve();
			resolved = true;
		});
		expect(result).toBeUndefined();
		expect(resolved).toBe(false);
	});
});
