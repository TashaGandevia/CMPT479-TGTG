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

	it('supports a positive custom delta', () => {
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

	it('handles zero value', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 0);
		expect(store.set).toHaveBeenCalledWith(1);
		expect(result).toBe(0);
	});

	it('handles a delta of 0', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 7, 0);
		expect(store.set).toHaveBeenCalledWith(7);
		expect(result).toBe(7);
	});

	it('handles floating point values', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 1.5, 0.25);
		expect(store.set).toHaveBeenCalledWith(1.75);
		expect(result).toBe(1.5);
	});

	it('uses string concatenation semantics when value is a string', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 'a', 1);
		expect(store.set).toHaveBeenCalledWith('a1');
		expect(result).toBe('a');
	});

	it('produces NaN when value is undefined', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, undefined);
		expect(store.set).toHaveBeenCalledTimes(1);
		expect(store.set.mock.calls[0][0]).toBeNaN();
		expect(result).toBeUndefined();
	});

	it('calls set on the store with the store as `this`', () => {
		const store = {
			value: 1,
			set(v) {
				this.value = v;
			}
		};
		const result = update_store(store, store.value);
		expect(store.value).toBe(2);
		expect(result).toBe(1);
	});

	it('returns the old value, allowing repeated calls to accumulate', () => {
		const store = {
			value: 0,
			set(v) {
				this.value = v;
			}
		};
		update_store(store, store.value);
		update_store(store, store.value);
		update_store(store, store.value, 10);
		expect(store.value).toBe(12);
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
