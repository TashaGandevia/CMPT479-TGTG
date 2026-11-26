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

	it('increments by a custom positive delta', () => {
		const d = make_derived(10);
		const result = update_derived(d.fn, 5);
		expect(result).toBe(10);
		expect(d.get()).toBe(15);
	});

	it('decrements with a negative delta', () => {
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

	it('handles floats', () => {
		const d = make_derived(1.5);
		const result = update_derived(d.fn, 1);
		expect(result).toBe(1.5);
		expect(d.get()).toBe(2.5);
	});

	it('works with bigint values', () => {
		const d = make_derived(10n);
		const result = update_derived(d.fn);
		expect(result).toBe(10n);
		expect(d.get()).toBe(11n);
		expect(typeof d.get()).toBe('bigint');
	});

	it('converts delta to BigInt for bigint values', () => {
		const d = make_derived(10n);
		const result = update_derived(d.fn, -1);
		expect(result).toBe(10n);
		expect(d.get()).toBe(9n);
	});

	it('works with bigint and custom delta', () => {
		const d = make_derived(100n);
		update_derived(d.fn, 50);
		expect(d.get()).toBe(150n);
	});

	it('calls derived once to read and once to write', () => {
		const d = make_derived(1);
		update_derived(d.fn);
		expect(d.fn).toHaveBeenCalledTimes(2);
		expect(d.fn.mock.calls[0]).toEqual([]);
		expect(d.fn.mock.calls[1]).toEqual([2]);
	});

	it('produces NaN for undefined values', () => {
		const d = make_derived(undefined);
		const result = update_derived(d.fn);
		expect(result).toBeUndefined();
		expect(d.get()).toBeNaN();
	});

	it('coerces numeric strings via JS addition semantics', () => {
		const d = make_derived('a');
		const result = update_derived(d.fn);
		expect(result).toBe('a');
		expect(d.get()).toBe('a1');
	});

	it('treats null as 0', () => {
		const d = make_derived(null);
		const result = update_derived(d.fn, 2);
		expect(result).toBeNull();
		expect(d.get()).toBe(2);
	});

	it('propagates errors thrown by derived', () => {
		const fn = () => {
			throw new Error('boom');
		};
		expect(() => update_derived(fn)).toThrow('boom');
	});

	it('throws when mixing bigint with a non-integer delta', () => {
		const d = make_derived(1n);
		expect(() => update_derived(d.fn, 1.5)).toThrow();
	});
});
