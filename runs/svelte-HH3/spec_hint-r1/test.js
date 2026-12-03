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
	return fn;
}

describe('update_derived', () => {
	it('increments a number by 1 by default and returns the old value', () => {
		const derived = make_derived(5);
		const result = update_derived(derived);
		expect(result).toBe(5);
		expect(derived()).toBe(6);
	});

	it('increments by a custom positive delta', () => {
		const derived = make_derived(10);
		const result = update_derived(derived, 5);
		expect(result).toBe(10);
		expect(derived()).toBe(15);
	});

	it('decrements with a negative delta', () => {
		const derived = make_derived(10);
		const result = update_derived(derived, -1);
		expect(result).toBe(10);
		expect(derived()).toBe(9);
	});

	it('handles zero delta', () => {
		const derived = make_derived(3);
		const result = update_derived(derived, 0);
		expect(result).toBe(3);
		expect(derived()).toBe(3);
	});

	it('works with bigint values and default delta', () => {
		const derived = make_derived(5n);
		const result = update_derived(derived);
		expect(result).toBe(5n);
		expect(derived()).toBe(6n);
	});

	it('works with bigint values and custom delta', () => {
		const derived = make_derived(10n);
		const result = update_derived(derived, -3);
		expect(result).toBe(10n);
		expect(derived()).toBe(7n);
	});

	it('calls the getter once and the setter once with the new value', () => {
		const derived = make_derived(1);
		update_derived(derived, 2);
		expect(derived).toHaveBeenCalledTimes(2);
		expect(derived).toHaveBeenNthCalledWith(1);
		expect(derived).toHaveBeenNthCalledWith(2, 3);
	});

	it('handles floating point deltas', () => {
		const derived = make_derived(1.5);
		const result = update_derived(derived, 0.5);
		expect(result).toBe(1.5);
		expect(derived()).toBe(2);
	});

	it('returns the old value even when called repeatedly', () => {
		const derived = make_derived(0);
		expect(update_derived(derived)).toBe(0);
		expect(update_derived(derived)).toBe(1);
		expect(update_derived(derived)).toBe(2);
		expect(derived()).toBe(3);
	});

	it('produces NaN when value is undefined', () => {
		const derived = make_derived(undefined);
		const result = update_derived(derived);
		expect(result).toBeUndefined();
		expect(derived()).toBeNaN();
	});

	it('throws when mixing bigint value with non-integer delta', () => {
		const derived = make_derived(1n);
		expect(() => update_derived(derived, 1.5)).toThrow();
	});
});
