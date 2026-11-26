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

	it('handles zero delta', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 3, 0);
		expect(store.set).toHaveBeenCalledWith(3);
		expect(result).toBe(3);
	});

	it('handles undefined d as default', () => {
		const store = { set: vi.fn() };
		update_store(store, 1, undefined);
		expect(store.set).toHaveBeenCalledWith(2);
	});

	it('handles floating point values', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 1.5, 0.25);
		expect(store.set).toHaveBeenCalledWith(1.75);
		expect(result).toBe(1.5);
	});

	it('handles negative store values', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, -2);
		expect(store.set).toHaveBeenCalledWith(-1);
		expect(result).toBe(-2);
	});

	it('works with a real store-like object', () => {
		let value = 0;
		const store = {
			set(v) {
				value = v;
			}
		};
		const old = update_store(store, value);
		expect(old).toBe(0);
		expect(value).toBe(1);
		const old2 = update_store(store, value, 10);
		expect(old2).toBe(1);
		expect(value).toBe(11);
	});

	it('propagates errors thrown by store.set', () => {
		const store = {
			set() {
				throw new Error('boom');
			}
		};
		expect(() => update_store(store, 1)).toThrow('boom');
	});

	it('coerces string values via + (string concatenation semantics)', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, '1');
		expect(store.set).toHaveBeenCalledWith('11');
		expect(result).toBe('1');
	});

	it('produces NaN for undefined store value', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, undefined);
		expect(store.set).toHaveBeenCalledWith(NaN);
		expect(result).toBeUndefined();
	});
});
