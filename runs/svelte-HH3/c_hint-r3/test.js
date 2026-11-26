import { describe, it, expect, vi } from 'vitest';
import { update_derived } from '../packages/svelte/src/internal/server/index.js';

describe('update_derived', () => {
	it('increments a number by 1 by default and returns the old value', () => {
		let current = 5;
		const derived = vi.fn((v) => {
			if (arguments.length === 0) return current;
		});
		const fn = vi.fn(function (...args) {
			if (args.length === 0) return current;
			current = args[0];
		});
		const result = update_derived(fn);
		expect(result).toBe(5);
		expect(current).toBe(6);
		expect(fn).toHaveBeenCalledTimes(2);
		expect(fn).toHaveBeenNthCalledWith(1);
		expect(fn).toHaveBeenNthCalledWith(2, 6);
		void derived;
	});

	it('decrements with d = -1 and returns the old value', () => {
		let current = 10;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		expect(update_derived(fn, -1)).toBe(10);
		expect(current).toBe(9);
	});

	it('supports arbitrary numeric increments', () => {
		let current = 1.5;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		expect(update_derived(fn, 2.5)).toBe(1.5);
		expect(current).toBe(4);
	});

	it('handles bigint values with default increment', () => {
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

	it('handles bigint values with custom increment (converted to BigInt)', () => {
		let current = 100n;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		expect(update_derived(fn, -5)).toBe(100n);
		expect(current).toBe(95n);
	});

	it('throws when bigint value is combined with a non-integer increment', () => {
		let current = 1n;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		expect(() => update_derived(fn, 1.5)).toThrow();
		expect(current).toBe(1n);
	});

	it('throws when bigint increment is already a bigint? (BigInt(d) accepts bigint)', () => {
		let current = 1n;
		const fn = (...args) => {
			if (args.length === 0) return current;
			current = args[0];
		};
		expect(update_derived(fn, 2n)).toBe(1n);
		expect(current).toBe(3n);
	});

	it('propagates errors thrown by the derived getter', () => {
		const fn = () => {
			throw new Error('boom');
		};
		expect(() => update_derived(fn)).toThrow('boom');
	});
});
