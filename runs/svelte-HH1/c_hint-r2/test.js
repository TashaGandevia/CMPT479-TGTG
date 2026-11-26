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

	it('handles zero values', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 0);
		expect(store.set).toHaveBeenCalledWith(1);
		expect(result).toBe(0);
	});

	it('handles floating point values', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 1.5, 0.5);
		expect(store.set).toHaveBeenCalledWith(2);
		expect(result).toBe(1.5);
	});

	it('d = 0 sets the same value', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 3, 0);
		expect(store.set).toHaveBeenCalledWith(3);
		expect(result).toBe(3);
	});

	it('concatenates strings via + semantics', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 'a', 1);
		expect(store.set).toHaveBeenCalledWith('a1');
		expect(result).toBe('a');
	});

	it('produces NaN for undefined values', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, undefined);
		expect(store.set).toHaveBeenCalledWith(NaN);
		expect(result).toBeUndefined();
	});

	it('works with a store that holds state', () => {
		let value = 1;
		const store = {
			set: (v) => {
				value = v;
			}
		};
		const old = update_store(store, value);
		expect(old).toBe(1);
		expect(value).toBe(2);
		const old2 = update_store(store, value, 2);
		expect(old2).toBe(2);
		expect(value).toBe(4);
	});

	it('propagates errors thrown by store.set', () => {
		const store = {
			set: () => {
				throw new Error('boom');
			}
		};
		expect(() => update_store(store, 1)).toThrow('boom');
	});
});
