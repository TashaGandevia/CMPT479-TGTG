import { describe, it, expect, vi } from 'vitest';
import { update_store } from '../packages/svelte/src/internal/client/reactivity/store.js';

describe('update_store', () => {
	it('increments by 1 by default and calls store.set with the new value', () => {
		const store = { set: vi.fn() };
		update_store(store, 5);
		expect(store.set).toHaveBeenCalledTimes(1);
		expect(store.set).toHaveBeenCalledWith(6);
	});

	it('returns the original value, not the updated one', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 5);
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
		update_store(store, 1.5, 0.25);
		expect(store.set).toHaveBeenCalledWith(1.75);
	});

	it('works with a real store-like object that holds state', () => {
		let value = 0;
		const store = {
			set: (v) => {
				value = v;
			}
		};
		const old = update_store(store, value);
		expect(old).toBe(0);
		expect(value).toBe(1);
		const old2 = update_store(store, value, 2);
		expect(old2).toBe(1);
		expect(value).toBe(3);
	});

	it('uses default delta when undefined is passed explicitly', () => {
		const store = { set: vi.fn() };
		update_store(store, 7, undefined);
		expect(store.set).toHaveBeenCalledWith(8);
	});

	it('concatenates when value is a string (JS + semantics)', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, '1');
		expect(store.set).toHaveBeenCalledWith('11');
		expect(result).toBe('1');
	});

	it('produces NaN when value is undefined', () => {
		const store = { set: vi.fn() };
		update_store(store, undefined);
		expect(store.set).toHaveBeenCalledWith(NaN);
	});

	it('propagates errors thrown by store.set', () => {
		const store = {
			set: () => {
				throw new Error('boom');
			}
		};
		expect(() => update_store(store, 1)).toThrow('boom');
	});

	it('throws if store has no set method', () => {
		expect(() => update_store({}, 1)).toThrow();
	});
});
