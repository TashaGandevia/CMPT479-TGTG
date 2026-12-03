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

	it('supports a negative delta', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 10, -1);
		expect(store.set).toHaveBeenCalledWith(9);
		expect(result).toBe(10);
	});

	it('supports a custom delta', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 2, 10);
		expect(store.set).toHaveBeenCalledWith(12);
		expect(result).toBe(2);
	});

	it('handles zero delta', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 3, 0);
		expect(store.set).toHaveBeenCalledWith(3);
		expect(result).toBe(3);
	});

	it('uses default delta when undefined is passed explicitly', () => {
		const store = { set: vi.fn() };
		update_store(store, 1, undefined);
		expect(store.set).toHaveBeenCalledWith(2);
	});

	it('works with floats', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 0.5, 0.25);
		expect(store.set).toHaveBeenCalledWith(0.75);
		expect(result).toBe(0.5);
	});

	it('updates a real store-like object', () => {
		let value = 1;
		const store = {
			set(v) {
				value = v;
			}
		};
		const result = update_store(store, value);
		expect(result).toBe(1);
		expect(value).toBe(2);
	});

	it('performs string concatenation semantics when value is a string (JS +)', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, '1', 1);
		expect(store.set).toHaveBeenCalledWith('11');
		expect(result).toBe('1');
	});

	it('produces NaN for non-numeric values', () => {
		const store = { set: vi.fn() };
		update_store(store, undefined, 1);
		expect(store.set).toHaveBeenCalledWith(NaN);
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
