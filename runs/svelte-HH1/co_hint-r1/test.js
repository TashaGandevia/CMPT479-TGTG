import { describe, it, expect, vi } from 'vitest';
import { update_store } from '../packages/svelte/src/internal/client/reactivity/store.js';

describe('update_store', () => {
	it('sets the store to store_value + 1 by default and returns the original value', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 5);
		expect(store.set).toHaveBeenCalledTimes(1);
		expect(store.set).toHaveBeenCalledWith(6);
		expect(result).toBe(5);
	});

	it('adds a custom positive delta', () => {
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

	it('works with a store that actually keeps state', () => {
		let value = 0;
		const store = {
			set(v) {
				value = v;
			}
		};
		const r1 = update_store(store, value);
		expect(r1).toBe(0);
		expect(value).toBe(1);
		const r2 = update_store(store, value);
		expect(r2).toBe(1);
		expect(value).toBe(2);
	});

	it('performs string concatenation for string values (JS + semantics)', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 'a', 1);
		expect(store.set).toHaveBeenCalledWith('a1');
		expect(result).toBe('a');
	});

	it('produces NaN for non-numeric values like undefined', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, undefined);
		expect(store.set).toHaveBeenCalledTimes(1);
		expect(store.set.mock.calls[0][0]).toBeNaN();
		expect(result).toBeUndefined();
	});

	it('supports bigint values with bigint delta', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 10n, 2n);
		expect(store.set).toHaveBeenCalledWith(12n);
		expect(result).toBe(10n);
	});

	it('propagates errors thrown by store.set', () => {
		const store = {
			set() {
				throw new Error('boom');
			}
		};
		expect(() => update_store(store, 1)).toThrow('boom');
	});

	it('throws if the store has no set method', () => {
		expect(() => update_store({}, 1)).toThrow(TypeError);
	});
});
