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

	it('uses a positive custom delta', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 10, 5);
		expect(store.set).toHaveBeenCalledWith(15);
		expect(result).toBe(10);
	});

	it('supports a negative delta (decrement)', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 10, -1);
		expect(store.set).toHaveBeenCalledWith(9);
		expect(result).toBe(10);
	});

	it('supports a zero delta', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 3, 0);
		expect(store.set).toHaveBeenCalledWith(3);
		expect(result).toBe(3);
	});

	it('works with floating point values', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 1.5, 0.25);
		expect(store.set).toHaveBeenCalledWith(1.75);
		expect(result).toBe(1.5);
	});

	it('treats an explicit undefined delta as the default of 1', () => {
		const store = { set: vi.fn() };
		update_store(store, 1, undefined);
		expect(store.set).toHaveBeenCalledWith(2);
	});

	it('performs string concatenation when store_value is a string (JS + semantics)', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 'a', 1);
		expect(store.set).toHaveBeenCalledWith('a1');
		expect(result).toBe('a');
	});

	it('produces NaN when store_value is undefined', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, undefined);
		expect(store.set).toHaveBeenCalledTimes(1);
		expect(store.set.mock.calls[0][0]).toBeNaN();
		expect(result).toBeUndefined();
	});

	it('works with a real store-like object and updates its state', () => {
		let value = 0;
		const store = {
			set(v) {
				value = v;
			}
		};
		const returned = update_store(store, value);
		expect(returned).toBe(0);
		expect(value).toBe(1);
		const returned2 = update_store(store, value, 2);
		expect(returned2).toBe(1);
		expect(value).toBe(3);
	});

	it('propagates errors thrown by store.set', () => {
		const store = {
			set() {
				throw new Error('boom');
			}
		};
		expect(() => update_store(store, 1)).toThrow('boom');
	});

	it('calls set on the store with the store as `this`', () => {
		const store = {
			set: vi.fn(function () {
				return this;
			})
		};
		update_store(store, 1);
		expect(store.set.mock.contexts[0]).toBe(store);
	});
});
