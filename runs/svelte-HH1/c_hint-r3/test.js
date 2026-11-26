import { describe, it, expect, vi } from 'vitest';
import { update_store } from '../packages/svelte/src/internal/client/reactivity/store.js';

describe('update_store', () => {
	it('increments by 1 by default and returns the original value', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 5);
		expect(store.set).toHaveBeenCalledTimes(1);
		expect(store.set).toHaveBeenCalledWith(6);
		expect(result).toBe(5);
	});

	it('decrements when d is -1', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 10, -1);
		expect(store.set).toHaveBeenCalledWith(9);
		expect(result).toBe(10);
	});

	it('supports arbitrary deltas', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 2, 10);
		expect(store.set).toHaveBeenCalledWith(12);
		expect(result).toBe(2);
	});

	it('handles zero values and zero delta', () => {
		const store = { set: vi.fn() };
		expect(update_store(store, 0)).toBe(0);
		expect(store.set).toHaveBeenLastCalledWith(1);
		expect(update_store(store, 7, 0)).toBe(7);
		expect(store.set).toHaveBeenLastCalledWith(7);
	});

	it('handles floats', () => {
		const store = { set: vi.fn() };
		update_store(store, 1.5, 0.5);
		expect(store.set).toHaveBeenCalledWith(2);
	});

	it('uses default when d is undefined', () => {
		const store = { set: vi.fn() };
		update_store(store, 3, undefined);
		expect(store.set).toHaveBeenCalledWith(4);
	});

	it('concatenates when store value is a string (plain + semantics)', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, '1');
		expect(store.set).toHaveBeenCalledWith('11');
		expect(result).toBe('1');
	});

	it('produces NaN for undefined values', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, undefined);
		expect(store.set).toHaveBeenCalledWith(NaN);
		expect(result).toBeUndefined();
	});

	it('works with a store that actually tracks its value', () => {
		let value = 1;
		const store = {
			set(v) {
				value = v;
			}
		};
		const old = update_store(store, value);
		expect(old).toBe(1);
		expect(value).toBe(2);
		const old2 = update_store(store, value, -5);
		expect(old2).toBe(2);
		expect(value).toBe(-3);
	});

	it('propagates errors thrown by store.set', () => {
		const store = {
			set() {
				throw new Error('boom');
			}
		};
		expect(() => update_store(store, 1)).toThrow('boom');
	});

	it('throws if store has no set method', () => {
		expect(() => update_store({}, 1)).toThrow();
	});
});
