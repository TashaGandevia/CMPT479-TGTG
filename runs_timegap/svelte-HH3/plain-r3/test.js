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

	it('handles floating point values', () => {
		const d = make_derived(1.5);
		const result = update_derived(d.fn, 0.25);
		expect(result).toBe(1.5);
		expect(d.get()).toBe(1.75);
	});

	it('handles bigint values with default delta', () => {
		const d = make_derived(10n);
		const result = update_derived(d.fn);
		expect(result).toBe(10n);
		expect(d.get()).toBe(11n);
	});

	it('handles bigint values with custom delta', () => {
		const d = make_derived(10n);
		const result = update_derived(d.fn, -3);
		expect(result).toBe(10n);
		expect(d.get()).toBe(7n);
	});

	it('calls the derived function once to read and once to write', () => {
		const d = make_derived(1);
		update_derived(d.fn, 2);
		expect(d.fn).toHaveBeenCalledTimes(2);
		expect(d.fn.mock.calls[0]).toEqual([]);
		expect(d.fn.mock.calls[1]).toEqual([3]);
	});

	it('works repeatedly, returning successive old values', () => {
		const d = make_derived(0);
		expect(update_derived(d.fn)).toBe(0);
		expect(update_derived(d.fn)).toBe(1);
		expect(update_derived(d.fn)).toBe(2);
		expect(d.get()).toBe(3);
	});

	it('throws a TypeError when mixing bigint with a non-integer delta', () => {
		const d = make_derived(1n);
		expect(() => update_derived(d.fn, 1.5)).toThrow();
	});

	it('concatenates for string values (value + delta)', () => {
		const d = make_derived('a');
		const result = update_derived(d.fn, 1);
		expect(result).toBe('a');
		expect(d.get()).toBe('a1');
	});
});
