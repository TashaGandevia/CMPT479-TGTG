import { describe, it, expect, vi } from 'vitest';
import { update_derived } from '../packages/svelte/src/internal/server/index.js';

describe('update_derived', () => {
	it('returns the old value and sets the incremented value (default d = 1)', () => {
		let current = 5;
		const derived = vi.fn((v) => {
			if (arguments.length === 0) return current;
			return current;
		});
		// use a proper getter/setter function
		const fn = vi.fn(function (...args) {
			if (args.length > 0) {
				current = args[0];
			}
			return current;
		});

		const result = update_derived(fn);
		expect(result).toBe(5);
		expect(current).toBe(6);
		expect(fn).toHaveBeenCalledTimes(2);
		expect(fn.mock.calls[0]).toEqual([]);
		expect(fn.mock.calls[1]).toEqual([6]);
	});

	it('supports decrementing with d = -1', () => {
		let current = 10;
		const fn = (...args) => {
			if (args.length > 0) current = args[0];
			return current;
		};
		const result = update_derived(fn, -1);
		expect(result).toBe(10);
		expect(current).toBe(9);
	});

	it('supports arbitrary d values', () => {
		let current = 1;
		const fn = (...args) => {
			if (args.length > 0) current = args[0];
			return current;
		};
		expect(update_derived(fn, 5)).toBe(1);
		expect(current).toBe(6);
	});

	it('works with bigint values', () => {
		let current = 10n;
		const fn = (...args) => {
			if (args.length > 0) current = args[0];
			return current;
		};
		const result = update_derived(fn);
		expect(result).toBe(10n);
		expect(current).toBe(11n);
		expect(typeof current).toBe('bigint');
	});

	it('works with bigint values and custom d', () => {
		let current = 10n;
		const fn = (...args) => {
			if (args.length > 0) current = args[0];
			return current;
		};
		const result = update_derived(fn, -3);
		expect(result).toBe(10n);
		expect(current).toBe(7n);
	});

	it('handles zero d', () => {
		let current = 3;
		const fn = (...args) => {
			if (args.length > 0) current = args[0];
			return current;
		};
		expect(update_derived(fn, 0)).toBe(3);
		expect(current).toBe(3);
	});

	it('handles floating point values', () => {
		let current = 1.5;
		const fn = (...args) => {
			if (args.length > 0) current = args[0];
			return current;
		};
		expect(update_derived(fn)).toBe(1.5);
		expect(current).toBe(2.5);
	});
});
