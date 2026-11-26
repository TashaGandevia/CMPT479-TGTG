import { describe, it, expect, vi } from 'vitest';
import { update_derived } from '../packages/svelte/src/internal/server/index.js';

describe('update_derived', () => {
	it('increments a number by 1 by default and returns the old value', () => {
		let current = 5;
		const derived = vi.fn((v) => {
			if (arguments.length === 0) return current;
		});
		// use a proper implementation relying on argument count
		const fn = function (...args) {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(fn);
		expect(result).toBe(5);
		expect(current).toBe(6);
	});

	it('increments by a custom positive amount', () => {
		let current = 10;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(fn, 5);
		expect(result).toBe(10);
		expect(current).toBe(15);
	});

	it('decrements with a negative amount', () => {
		let current = 10;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(fn, -1);
		expect(result).toBe(10);
		expect(current).toBe(9);
	});

	it('handles bigint values with default d', () => {
		let current = 10n;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(fn);
		expect(result).toBe(10n);
		expect(current).toBe(11n);
		expect(typeof current).toBe('bigint');
	});

	it('handles bigint values with custom d', () => {
		let current = 100n;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(fn, -3);
		expect(result).toBe(100n);
		expect(current).toBe(97n);
	});

	it('calls the derived getter first and then the setter with the new value', () => {
		let current = 1;
		const calls = [];
		const fn = (...args) => {
			calls.push(args);
			if (args.length === 0) return current;
			current = args[0];
		};
		update_derived(fn, 2);
		expect(calls).toEqual([[], [3]]);
	});

	it('works with a mock function', () => {
		const fn = vi.fn();
		fn.mockReturnValueOnce(7);
		const result = update_derived(fn);
		expect(result).toBe(7);
		expect(fn).toHaveBeenCalledTimes(2);
		expect(fn).toHaveBeenNthCalledWith(1);
		expect(fn).toHaveBeenNthCalledWith(2, 8);
	});

	it('coerces non-number values via addition (string concatenation)', () => {
		let current = 'a';
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(fn);
		expect(result).toBe('a');
		expect(current).toBe('a1');
	});

	it('produces NaN for undefined values', () => {
		let current = undefined;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(fn);
		expect(result).toBeUndefined();
		expect(current).toBeNaN();
	});

	it('throws when bigint value is combined with non-integer d', () => {
		let current = 1n;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		expect(() => update_derived(fn, 1.5)).toThrow();
		expect(current).toBe(1n);
	});
});
