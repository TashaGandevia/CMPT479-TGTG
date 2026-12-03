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
	fn.get = () => value;
	return fn;
}

describe('update_derived', () => {
	it('returns the old value and increments by 1 by default', () => {
		const derived = make_derived(5);
		const result = update_derived(derived);
		expect(result).toBe(5);
		expect(derived.get()).toBe(6);
	});

	it('increments by a custom positive amount', () => {
		const derived = make_derived(10);
		const result = update_derived(derived, 5);
		expect(result).toBe(10);
		expect(derived.get()).toBe(15);
	});

	it('decrements with negative d', () => {
		const derived = make_derived(10);
		const result = update_derived(derived, -1);
		expect(result).toBe(10);
		expect(derived.get()).toBe(9);
	});

	it('handles d = 0', () => {
		const derived = make_derived(3);
		const result = update_derived(derived, 0);
		expect(result).toBe(3);
		expect(derived.get()).toBe(3);
	});

	it('handles bigint values by converting d to BigInt', () => {
		const derived = make_derived(10n);
		const result = update_derived(derived);
		expect(result).toBe(10n);
		expect(derived.get()).toBe(11n);
	});

	it('handles bigint values with custom d', () => {
		const derived = make_derived(10n);
		const result = update_derived(derived, -3);
		expect(result).toBe(10n);
		expect(derived.get()).toBe(7n);
	});

	it('calls derived once as getter and once as setter', () => {
		const derived = make_derived(1);
		update_derived(derived, 2);
		expect(derived).toHaveBeenCalledTimes(2);
		expect(derived.mock.calls[0]).toEqual([]);
		expect(derived.mock.calls[1]).toEqual([3]);
	});

	it('handles floating point values', () => {
		const derived = make_derived(1.5);
		const result = update_derived(derived, 1);
		expect(result).toBe(1.5);
		expect(derived.get()).toBe(2.5);
	});

	it('throws when mixing bigint value and non-integer d', () => {
		const derived = make_derived(1n);
		expect(() => update_derived(derived, 1.5)).toThrow();
	});
});
