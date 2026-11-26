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
		const result = update_store(store, 10, -1);
		expect(store.set).toHaveBeenCalledWith(9);
		expect(result).toBe(10);
	});

	it('supports custom deltas', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 1, 10);
		expect(store.set).toHaveBeenCalledWith(11);
		expect(result).toBe(1);
	});

	it('handles zero values', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 0);
		expect(store.set).toHaveBeenCalledWith(1);
		expect(result).toBe(0);
	});

	it('handles floating point values', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 1.5, 0.25);
		expect(store.set).toHaveBeenCalledWith(1.75);
		expect(result).toBe(1.5);
	});

	it('d = 0 sets the same value', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, 3, 0);
		expect(store.set).toHaveBeenCalledWith(3);
		expect(result).toBe(3);
	});

	it('works with a real-ish store that holds state', () => {
		let value = 7;
		const store = {
			set(v) {
				value = v;
			}
		};
		const old = update_store(store, value);
		expect(old).toBe(7);
		expect(value).toBe(8);
		const old2 = update_store(store, value, -3);
		expect(old2).toBe(8);
		expect(value).toBe(5);
	});

	it('uses string concatenation semantics for string values (JS +)', () => {
		const store = { set: vi.fn() };
		const result = update_store(store, '1');
		expect(store.set).toHaveBeenCalledWith('11');
		expect(result).toBe('1');
	});

	it('treats explicit undefined delta as default', () => {
		const store = { set: vi.fn() };
		update_store(store, 2, undefined);
		expect(store.set).toHaveBeenCalledWith(3);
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
