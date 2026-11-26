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

	it('supports arbitrary deltas', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 10, 5);
		expect(store.set).toHaveBeenCalledWith(15);
		expect(result).toBe(10);
	});

	it('handles zero values', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 0);
		expect(store.set).toHaveBeenCalledWith(1);
		expect(result).toBe(0);
	});

	it('handles d = 0', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 3, 0);
		expect(store.set).toHaveBeenCalledWith(3);
		expect(result).toBe(3);
	});

	it('handles floating point values', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 1.5, 0.25);
		expect(store.set).toHaveBeenCalledWith(1.75);
		expect(result).toBe(1.5);
	});

	it('uses default when d is undefined', () => {
		const store = { set: vi.fn() };
		update_store(store, 2, undefined);
		expect(store.set).toHaveBeenCalledWith(3);
	});

	it('concatenates when store value is a string (plain + semantics)', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, '1');
		expect(store.set).toHaveBeenCalledWith('11');
		expect(result).toBe('1');
	});

	it('updates a real store-like object', () => {
		let value = 1;
		const store = {
			set(v) {
				value = v;
			}
		};
		const returned = update_store(store, value);
		expect(returned).toBe(1);
		expect(value).toBe(2);
		const returned2 = update_store(store, value, -3);
		expect(returned2).toBe(2);
		expect(value).toBe(-1);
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
