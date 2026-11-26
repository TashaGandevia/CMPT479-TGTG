import { describe, it, expect, vi } from 'vitest';
import { update_derived } from '../packages/svelte/src/internal/server/index.js';

describe('update_derived', () => {
	it('returns the old value and sets value + 1 by default', () => {
		const derived = vi.fn((v) => 5);
		const result = update_derived(derived);
		expect(result).toBe(5);
		expect(derived).toHaveBeenCalledTimes(2);
		expect(derived).toHaveBeenNthCalledWith(1);
		expect(derived).toHaveBeenNthCalledWith(2, 6);
	});

	it('supports negative delta', () => {
		const derived = vi.fn(() => 10);
		const result = update_derived(derived, -1);
		expect(result).toBe(10);
		expect(derived).toHaveBeenLastCalledWith(9);
	});

	it('supports arbitrary delta', () => {
		const derived = vi.fn(() => 1.5);
		const result = update_derived(derived, 2);
		expect(result).toBe(1.5);
		expect(derived).toHaveBeenLastCalledWith(3.5);
	});

	it('handles bigint values by converting delta to bigint', () => {
		const derived = vi.fn(() => 10n);
		const result = update_derived(derived);
		expect(result).toBe(10n);
		expect(derived).toHaveBeenLastCalledWith(11n);
	});

	it('handles bigint with custom delta', () => {
		const derived = vi.fn(() => 10n);
		update_derived(derived, -3);
		expect(derived).toHaveBeenLastCalledWith(7n);
	});

	it('works with a stateful derived getter/setter', () => {
		let state = 0;
		const derived = (v) => {
			if (arguments.length === 0 && v === undefined) return state;
			return state;
		};
		const fn = function (...args) {
			if (args.length === 0) return state;
			state = args[0];
			return state;
		};
		expect(update_derived(fn)).toBe(0);
		expect(update_derived(fn)).toBe(1);
		expect(state).toBe(2);
		expect(derived).toBeTypeOf('function');
	});

	it('throws a TypeError when mixing bigint value with non-integer delta', () => {
		const derived = vi.fn(() => 1n);
		expect(() => update_derived(derived, 1.5)).toThrow();
	});

	it('does not set value if reading throws', () => {
		const derived = vi.fn(() => {
			throw new Error('boom');
		});
		expect(() => update_derived(derived)).toThrow('boom');
		expect(derived).toHaveBeenCalledTimes(1);
	});

	it('concatenates for string values (value + number)', () => {
		const derived = vi.fn(() => 'a');
		const result = update_derived(derived);
		expect(result).toBe('a');
		expect(derived).toHaveBeenLastCalledWith('a1');
	});
});
