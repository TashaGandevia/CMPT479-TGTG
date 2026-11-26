import { describe, it, expect, vi } from 'vitest';
import { update_derived } from '../packages/svelte/src/internal/server/index.js';

function make_derived(initial) {
	let value = initial;
	const fn = vi.fn((...args) => {
		if (args.length > 0) {
			value = args[0];
		}
		return value;
	});
	return { fn, get: () => value };
}

describe('update_derived', () => {
	it('increments a number by 1 by default and returns the old value', () => {
		const d = make_derived(5);
		const result = update_derived(d.fn);
		expect(result).toBe(5);
		expect(d.get()).toBe(6);
	});

	it('increments by a custom positive amount', () => {
		const d = make_derived(10);
		const result = update_derived(d.fn, 5);
		expect(result).toBe(10);
		expect(d.get()).toBe(15);
	});

	it('decrements with a negative amount', () => {
		const d = make_derived(10);
		const result = update_derived(d.fn, -1);
		expect(result).toBe(10);
		expect(d.get()).toBe(9);
	});

	it('handles zero delta', () => {
		const d = make_derived(3);
		const result = update_derived(d.fn, 0);
		expect(result).toBe(3);
		expect(d.get()).toBe(3);
	});

	it('handles bigint values with default delta', () => {
		const d = make_derived(10n);
		const result = update_derived(d.fn);
		expect(result).toBe(10n);
		expect(d.get()).toBe(11n);
		expect(typeof d.get()).toBe('bigint');
	});

	it('handles bigint values with custom delta', () => {
		const d = make_derived(10n);
		const result = update_derived(d.fn, -1);
		expect(result).toBe(10n);
		expect(d.get()).toBe(9n);
	});

	it('calls the derived getter once and then the setter with the new value', () => {
		const d = make_derived(1);
		update_derived(d.fn, 2);
		expect(d.fn).toHaveBeenCalledTimes(2);
		expect(d.fn.mock.calls[0]).toEqual([]);
		expect(d.fn.mock.calls[1]).toEqual([3]);
	});

	it('works with floating point numbers', () => {
		const d = make_derived(1.5);
		const result = update_derived(d.fn);
		expect(result).toBe(1.5);
		expect(d.get()).toBe(2.5);
	});

	it('coerces undefined to NaN when incrementing', () => {
		const d = make_derived(undefined);
		const result = update_derived(d.fn);
		expect(result).toBeUndefined();
		expect(d.get()).toBeNaN();
	});

	it('mixing bigint value with number delta converts delta to bigint', () => {
		const d = make_derived(0n);
		expect(() => update_derived(d.fn, 3)).not.toThrow();
		expect(d.get()).toBe(3n);
	});
});
