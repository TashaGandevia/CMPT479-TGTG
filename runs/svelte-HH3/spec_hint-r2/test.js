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
		const result = update_derived(derived, 0);
		expect(result).toBe(3);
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
		const result = update_derived(derived, 2);
		expect(result).toBe(1.5);
		expect(derived()).toBe(3.5);
	});

	it('calls derived once to read and once with the new value to write', () => {
		const derived = make_derived(1);
		update_derived(derived, 2);
		expect(derived).toHaveBeenCalledTimes(2);
		expect(derived.mock.calls[0]).toEqual([]);
		expect(derived.mock.calls[1]).toEqual([3]);
	});

	it('works with a derived that ignores writes', () => {
		const derived = vi.fn(() => 7);
		const result = update_derived(derived, 1);
		expect(result).toBe(7);
		expect(derived).toHaveBeenLastCalledWith(8);
	});

	it('concatenates when value is a string (non-numeric behaviour)', () => {
		const derived = make_derived('a');
		const result = update_derived(derived, 1);
		expect(result).toBe('a');
		expect(derived()).toBe('a1');
	});

	it('throws when mixing bigint with a non-integer delta', () => {
		const derived = make_derived(1n);
		expect(() => update_derived(derived, 1.5)).toThrow();
	});

	it('propagates errors thrown by derived', () => {
		const derived = vi.fn(() => {
			throw new Error('boom');
		});
		expect(() => update_derived(derived)).toThrow('boom');
	});
});
