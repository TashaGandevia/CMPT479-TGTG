import { describe, it, expect, vi } from 'vitest';
import { update_derived } from '../packages/svelte/src/internal/server/index.js';

describe('update_derived', () => {
	it('increments a number by 1 by default and returns the old value', () => {
		let current = 5;
		const derived = vi.fn((v) => {
			if (arguments.length === 0) return current;
		});
		// use a proper function to track argument counts
		const d = function (...args) {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(d);
		expect(result).toBe(5);
		expect(current).toBe(6);
		expect(derived).not.toHaveBeenCalled();
	});

	it('adds a custom positive delta', () => {
		let current = 10;
		const d = function (...args) {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(d, 5);
		expect(result).toBe(10);
		expect(current).toBe(15);
	});

	it('supports negative delta (decrement)', () => {
		let current = 10;
		const d = function (...args) {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(d, -1);
		expect(result).toBe(10);
		expect(current).toBe(9);
	});

	it('handles bigint values by converting delta to bigint', () => {
		let current = 10n;
		const d = function (...args) {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(d);
		expect(result).toBe(10n);
		expect(current).toBe(11n);
		expect(typeof current).toBe('bigint');
	});

	it('handles bigint values with custom delta', () => {
		let current = 100n;
		const d = function (...args) {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(d, -3);
		expect(result).toBe(100n);
		expect(current).toBe(97n);
	});

	it('calls the derived getter first and then the setter with the new value', () => {
		const calls = [];
		let current = 1;
		const d = function (...args) {
			calls.push(args);
			if (args.length === 0) return current;
			current = args[0];
		};
		update_derived(d, 2);
		expect(calls).toEqual([[], [3]]);
	});

	it('works with a vi.fn mock', () => {
		const d = vi.fn();
		d.mockReturnValueOnce(7);
		const result = update_derived(d, 3);
		expect(result).toBe(7);
		expect(d).toHaveBeenCalledTimes(2);
		expect(d).toHaveBeenNthCalledWith(1);
		expect(d).toHaveBeenNthCalledWith(2, 10);
	});

	it('throws when mixing bigint value with non-integer delta', () => {
		const d = vi.fn().mockReturnValueOnce(1n);
		expect(() => update_derived(d, 1.5)).toThrow();
	});

	it('produces NaN for undefined value with number delta', () => {
		const d = vi.fn().mockReturnValueOnce(undefined);
		const result = update_derived(d);
		expect(result).toBeUndefined();
		expect(d).toHaveBeenLastCalledWith(NaN);
	});

	it('coerces string values via + concatenation', () => {
		const d = vi.fn().mockReturnValueOnce('a');
		const result = update_derived(d);
		expect(result).toBe('a');
		expect(d).toHaveBeenLastCalledWith('a1');
	});
});
