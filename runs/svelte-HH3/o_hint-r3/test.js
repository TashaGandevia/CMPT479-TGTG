import { describe, it, expect, vi } from 'vitest';
import { update_derived } from '../packages/svelte/src/internal/server/index.js';

function make_derived(initial) {
	let value = initial;
	const fn = vi.fn((...args) => {
		if (args.length > 0) {
			value = args[0];
			return undefined;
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

	it('adds a custom positive delta', () => {
		const derived = make_derived(10);
		const result = update_derived(derived, 5);
		expect(result).toBe(10);
		expect(derived()).toBe(15);
	});

	it('supports negative delta (decrement)', () => {
		const derived = make_derived(10);
		const result = update_derived(derived, -1);
		expect(result).toBe(10);
		expect(derived()).toBe(9);
	});

	it('handles zero value', () => {
		const derived = make_derived(0);
		expect(update_derived(derived)).toBe(0);
		expect(derived()).toBe(1);
	});

	it('handles bigint values with default delta', () => {
		const derived = make_derived(10n);
		const result = update_derived(derived);
		expect(result).toBe(10n);
		expect(derived()).toBe(11n);
	});

	it('handles bigint values with custom delta', () => {
		const derived = make_derived(10n);
		const result = update_derived(derived, -1);
		expect(result).toBe(10n);
		expect(derived()).toBe(9n);
	});

	it('does not throw with bigint and numeric delta (converts delta to BigInt)', () => {
		const derived = make_derived(2n);
		expect(() => update_derived(derived, 3)).not.toThrow();
		expect(derived()).toBe(5n);
	});

	it('calls the getter first, then the setter with the new value', () => {
		const derived = make_derived(1);
		update_derived(derived, 2);
		expect(derived).toHaveBeenCalledTimes(2);
		expect(derived.mock.calls[0]).toEqual([]);
		expect(derived.mock.calls[1]).toEqual([3]);
	});

	it('handles floating-point numbers', () => {
		const derived = make_derived(1.5);
		expect(update_derived(derived, 0.25)).toBe(1.5);
		expect(derived()).toBe(1.75);
	});

	it('mixes number mixed-type: bigint throws for non-integer delta', () => {
		const derived = make_derived(1n);
		expect(() => update_derived(derived, 1.5)).toThrow();
	});

	it('returns the old value on repeated calls', () => {
		const derived = make_derived(0);
		expect(update_derived(derived)).toBe(0);
		expect(update_derived(derived)).toBe(1);
		expect(update_derived(derived)).toBe(2);
		expect(derived()).toBe(3);
	});
});
