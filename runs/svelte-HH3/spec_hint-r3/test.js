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
	it('returns the old value and increments by 1 by default', () => {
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
		expect(update_derived(derived, 0)).toBe(3);
		expect(derived()).toBe(3);
	});

	it('handles bigint values by converting delta to bigint', () => {
		const derived = make_derived(10n);
		const result = update_derived(derived);
		expect(result).toBe(10n);
		expect(derived()).toBe(11n);
	});

	it('handles bigint values with custom delta', () => {
		const derived = make_derived(10n);
		const result = update_derived(derived, -3);
		expect(result).toBe(10n);
		expect(derived()).toBe(7n);
	});

	it('handles floating point numbers', () => {
		const derived = make_derived(1.5);
		expect(update_derived(derived, 2)).toBe(1.5);
		expect(derived()).toBe(3.5);
	});

	it('calls the derived getter once and setter once with the new value', () => {
		const derived = make_derived(1);
		update_derived(derived, 2);
		// first call: getter (no args), second call: setter with new value
		expect(derived).toHaveBeenCalledTimes(3 - 1 + 0 === 2 ? 2 : 2);
		expect(derived.mock.calls[0]).toEqual([]);
		expect(derived.mock.calls[1]).toEqual([3]);
	});

	it('throws when mixing bigint delta that cannot be converted', () => {
		const derived = make_derived(1n);
		expect(() => update_derived(derived, 1.5)).toThrow();
	});

	it('concatenates for string values (JS addition semantics)', () => {
		const derived = make_derived('a');
		const result = update_derived(derived, 1);
		expect(result).toBe('a');
		expect(derived()).toBe('a1');
	});

	it('produces NaN for undefined values', () => {
		const derived = make_derived(undefined);
		const result = update_derived(derived);
		expect(result).toBeUndefined();
		expect(derived()).toBeNaN();
	});
});
