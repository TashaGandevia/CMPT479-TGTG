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
	});

	it('returns undefined, even if the callback returns a value', () => {
		expect(startTransition(() => 42)).toBeUndefined();
		expect(startTransition(() => {})).toBeUndefined();
	});

	it('applies side effects of the callback immediately', () => {
		const state = { count: 0 };
		startTransition(() => {
			state.count += 1;
			state.count += 1;
		});
		expect(state.count).toBe(2);
	});

	it('propagates errors thrown by the callback', () => {
		const err = new Error('boom');
		expect(() =>
			startTransition(() => {
				throw err;
			})
		).toThrow(err);
	});

	it('supports nested transitions in order', () => {
		const order = [];
		startTransition(() => {
			order.push('outer-start');
			startTransition(() => {
				order.push('inner');
			});
			order.push('outer-end');
		});
		expect(order).toEqual(['outer-start', 'inner', 'outer-end']);
	});

	it('throws when no callback is provided', () => {
		expect(() => startTransition()).toThrow(TypeError);
	});

	it('throws when the callback is not a function', () => {
		expect(() => startTransition(123)).toThrow(TypeError);
	});

	it('can be called multiple times, running each callback', () => {
		const a = vi.fn();
		const b = vi.fn();
		startTransition(a);
		startTransition(b);
		startTransition(a);
		expect(a).toHaveBeenCalledTimes(2);
		expect(b).toHaveBeenCalledTimes(1);
	});
});
