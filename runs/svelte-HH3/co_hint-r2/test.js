import { describe, it, expect, vi } from 'vitest';
import { update_derived } from '../packages/svelte/src/internal/server/index.js';

describe('update_derived', () => {
	it('increments a number by 1 by default and returns the old value', () => {
		let current = 5;
		const derived = vi.fn((v) => {
			if (arguments.length === 0) return current;
		});
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(fn);
		expect(result).toBe(5);
		expect(current).toBe(6);
		expect(derived).not.toHaveBeenCalled();
	});

	it('adds a custom number delta', () => {
		let current = 10;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		const result = update_derived(fn, 5);
		expect(result).toBe(10);
		expect(current).toBe(15);
	});

	it('supports negative delta', () => {
		let current = 10;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		expect(update_derived(fn, -1)).toBe(10);
		expect(current).toBe(9);
	});

	it('handles bigint values by converting delta to bigint', () => {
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

	it('handles bigint values with custom delta', () => {
		let current = 100n;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		update_derived(fn, -3);
		expect(current).toBe(97n);
	});

	it('calls derived once to read and once to write with the new value', () => {
		const fn = vi.fn((...args) => (args.length === 0 ? 1 : undefined));
		update_derived(fn, 2);
		expect(fn).toHaveBeenCalledTimes(2);
		expect(fn.mock.calls[0]).toEqual([]);
		expect(fn.mock.calls[1]).toEqual([3]);
	});

	it('works with a zero delta', () => {
		let current = 7;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		expect(update_derived(fn, 0)).toBe(7);
		expect(current).toBe(7);
	});

	it('throws when mixing bigint value with non-integer delta', () => {
		const fn = (...args) => (args.length === 0 ? 1n : undefined);
		expect(() => update_derived(fn, 1.5)).toThrow();
	});
});
