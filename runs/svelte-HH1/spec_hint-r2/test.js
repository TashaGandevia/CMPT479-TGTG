import { describe, it, expect, vi } from 'vitest';
import { update_store } from '../packages/svelte/src/internal/client/reactivity/store.js';

describe('update_store', () => {
	it('sets the store to value + 1 by default and returns the original value', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 5);
		expect(store.set).toHaveBeenCalledTimes(1);
		expect(store.set).toHaveBeenCalledWith(6);
		expect(result).toBe(5);
	});

	it('supports a custom positive delta', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 10, 5);
		expect(store.set).toHaveBeenCalledWith(15);
		expect(result).toBe(10);
	});

	it('supports a negative delta (decrement)', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 3, -1);
		expect(store.set).toHaveBeenCalledWith(2);
		expect(result).toBe(3);
	});

	it('handles zero delta', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 7, 0);
		expect(store.set).toHaveBeenCalledWith(7);
		expect(result).toBe(7);
	});

	it('handles zero and negative values', () => {
		const store = { set: vi.fn() };
		expect(update_store(store, 0)).toBe(0);
		expect(store.set).toHaveBeenLastCalledWith(1);
		expect(update_store(store, -4)).toBe(-4);
		expect(store.set).toHaveBeenLastCalledWith(-3);
	});

	it('handles floating point values', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 1.5, 0.25);
		expect(store.set).toHaveBeenCalledWith(1.75);
		expect(result).toBe(1.5);
	});

	it('uses default delta when undefined is passed explicitly', () => {
		const store = { set: vi.fn() };
		update_store(store, 1, undefined);
		expect(store.set).toHaveBeenCalledWith(2);
	});

	it('performs string concatenation semantics for string values (JS +)', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 'a', 1);
		expect(store.set).toHaveBeenCalledWith('a1');
		expect(result).toBe('a');
	});

	it('produces NaN for non-numeric values like undefined', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, undefined);
		expect(store.set).toHaveBeenCalledWith(NaN);
		expect(result).toBeUndefined();
	});

	it('works with a real-like store that keeps state', () => {
		let value = 1;
		const store = {
			set(v) {
				value = v;
			}
		};
		const old1 = update_store(store, value);
		const old2 = update_store(store, value);
		const old3 = update_store(store, value, -10);
		expect([old1, old2, old3]).toEqual([1, 2, 3]);
		expect(value).toBe(-7);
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
