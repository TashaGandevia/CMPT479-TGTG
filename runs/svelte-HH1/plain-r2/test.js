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
		const result = update_store(store, 5, -1);
		expect(store.set).toHaveBeenCalledWith(4);
		expect(result).toBe(5);
	});

	it('supports custom deltas', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 10, 5);
		expect(store.set).toHaveBeenCalledWith(15);
		expect(result).toBe(10);
	});

	it('handles zero values and zero delta', () => {
		const store = { set: vi.fn() };
		expect(update_store(store, 0)).toBe(0);
		expect(store.set).toHaveBeenLastCalledWith(1);
		expect(update_store(store, 3, 0)).toBe(3);
		expect(store.set).toHaveBeenLastCalledWith(3);
	});

	it('handles floating point and negative numbers', () => {
		const store = { set: vi.fn() };
		update_store(store, -2, 1);
		expect(store.set).toHaveBeenLastCalledWith(-1);
		update_store(store, 1.5, 0.5);
		expect(store.set).toHaveBeenLastCalledWith(2);
	});

	it('uses the default when d is undefined', () => {
		const store = { set: vi.fn() };
		update_store(store, 1, undefined);
		expect(store.set).toHaveBeenCalledWith(2);
	});

	it('works with a real store-like object', () => {
		let value = 1;
		const store = {
			set(v) {
				value = v;
			}
		};
		const old = update_store(store, value);
		expect(old).toBe(1);
		expect(value).toBe(2);
		const old2 = update_store(store, value, 3);
		expect(old2).toBe(2);
		expect(value).toBe(5);
	});

	it('produces NaN for non-numeric values via arithmetic', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, undefined);
		expect(store.set).toHaveBeenCalledWith(NaN);
		expect(result).toBeUndefined();
	});

	it('performs string concatenation if value is a string', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, '5');
		expect(store.set).toHaveBeenCalledWith('51');
		expect(result).toBe('5');
	});

	it('propagates errors thrown by store.set', () => {
		const store = {
			set() {
				throw new Error('boom');
			}
		};
		expect(() => update_store(store, 1)).toThrow('boom');
	});
});
