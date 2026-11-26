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

	it('handles zero delta', () => {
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

	it('handles negative and zero store values', () => {
		const store = { set: vi.fn() };
		expect(update_store(store, 0)).toBe(0);
		expect(store.set).toHaveBeenLastCalledWith(1);
		expect(update_store(store, -3)).toBe(-3);
		expect(store.set).toHaveBeenLastCalledWith(-2);
	});

	it('uses default when d is explicitly undefined', () => {
		const store = { set: vi.fn() };
		update_store(store, 2, undefined);
		expect(store.set).toHaveBeenCalledWith(3);
	});

	it('performs string concatenation semantics for string values (JS +)', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, '1');
		expect(store.set).toHaveBeenCalledWith('11');
		expect(result).toBe('1');
	});

	it('works with a real store-like object that updates its value', () => {
		let value = 0;
		const store = {
			set(v) {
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

	it('propagates errors thrown by store.set', () => {
		const store = {
			set() {
				throw new Error('boom');
			}
		};
		expect(() => update_store(store, 1)).toThrow('boom');
	});
});
