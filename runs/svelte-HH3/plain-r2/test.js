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
	it('increments a number by 1 by default and returns the old value', () => {
		const derived = make_derived(5);
		const result = update_derived(derived);
		expect(result).toBe(5);
		expect(derived.get()).toBe(6);
	});

	it('increments by a custom positive delta', () => {
		const derived = make_derived(10);
		const result = update_derived(derived, 5);
		expect(result).toBe(10);
		expect(derived.get()).toBe(15);
	});

	it('decrements with a negative delta', () => {
		const derived = make_derived(10);
		const result = update_derived(derived, -1);
		expect(result).toBe(10);
		expect(derived.get()).toBe(9);
	});

	it('handles bigint values with default delta', () => {
		const derived = make_derived(10n);
		const result = update_derived(derived);
		expect(result).toBe(10n);
		expect(derived.get()).toBe(11n);
	});

	it('handles bigint values with custom delta', () => {
		const derived = make_derived(10n);
		const result = update_derived(derived, -3);
		expect(result).toBe(10n);
		expect(derived.get()).toBe(7n);
	});

	it('calls the derived function once to read and once to write', () => {
		const derived = make_derived(1);
		update_derived(derived, 2);
		expect(derived).toHaveBeenCalledTimes(2);
		expect(derived.mock.calls[0]).toEqual([]);
		expect(derived.mock.calls[1]).toEqual([3]);
	});

	it('works with zero delta', () => {
		const derived = make_derived(4);
		const result = update_derived(derived, 0);
		expect(result).toBe(4);
		expect(derived.get()).toBe(4);
	});

	it('handles floating point values', () => {
		const derived = make_derived(1.5);
		const result = update_derived(derived, 1);
		expect(result).toBe(1.5);
		expect(derived.get()).toBe(2.5);
	});

	it('throws when mixing bigint value with a non-integer number delta', () => {
		const derived = make_derived(1n);
		expect(() => update_derived(derived, 1.5)).toThrow();
	});

	it('coerces non-number values via addition (string concatenation)', () => {
		const derived = make_derived('a');
		const result = update_derived(derived);
		expect(result).toBe('a');
		expect(derived.get()).toBe('a1');
	});
});
