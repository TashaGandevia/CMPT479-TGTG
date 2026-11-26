import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { proxy_map, mismatch } = vi.hoisted(() => ({
	proxy_map: new WeakMap(),
	mismatch: vi.fn()
}));

vi.mock('../packages/svelte/src/internal/client/warnings.js', () => ({
	state_proxy_equality_mismatch: mismatch
}));

vi.mock('../packages/svelte/src/internal/client/proxy.js', () => ({
	get_proxied_value: (value) => {
		const mapped = proxy_map.get(value);
		return mapped === undefined ? value : mapped;
	}
}));

import { init_array_prototype_warnings } from '../packages/svelte/src/internal/client/dev/equality.js';

const original_index_of = Array.prototype.indexOf;
const original_last_index_of = Array.prototype.lastIndexOf;
const original_includes = Array.prototype.includes;

function restore() {
	Array.prototype.indexOf = original_index_of;
	Array.prototype.lastIndexOf = original_last_index_of;
	Array.prototype.includes = original_includes;
	delete Array.__svelte_cleanup;
}

describe('init_array_prototype_warnings', () => {
	let raw;
	let proxy;

	beforeEach(() => {
		restore();
		mismatch.mockClear();
		raw = { a: 1 };
		proxy = { proxy_of: raw };
		proxy_map.set(proxy, raw);
		init_array_prototype_warnings();
	});

	afterEach(() => {
		restore();
	});

	it('patches the array prototype methods and registers a cleanup', () => {
		expect(Array.prototype.indexOf).not.toBe(original_index_of);
		expect(Array.prototype.lastIndexOf).not.toBe(original_last_index_of);
		expect(Array.prototype.includes).not.toBe(original_includes);
		expect(typeof Array.__svelte_cleanup).toBe('function');
	});

	it('indexOf behaves normally when the item is found', () => {
		const arr = [1, 2, 3, 2];
		expect(arr.indexOf(2)).toBe(1);
		expect(arr.indexOf(2, 2)).toBe(3);
		expect(arr.indexOf(5)).toBe(-1);
		expect(mismatch).not.toHaveBeenCalled();
	});

	it('indexOf warns when the proxied value matches the item', () => {
		const arr = [proxy];
		expect(arr.indexOf(raw)).toBe(-1);
		expect(mismatch).toHaveBeenCalledTimes(1);
		expect(mismatch).toHaveBeenCalledWith('array.indexOf(...)');
	});

	it('indexOf does not warn when the item is found directly', () => {
		const arr = [proxy];
		expect(arr.indexOf(proxy)).toBe(0);
		expect(mismatch).not.toHaveBeenCalled();
	});

	it('indexOf respects from_index when checking for mismatches', () => {
		const arr = [proxy];
		expect(arr.indexOf(raw, 1)).toBe(-1);
		expect(mismatch).not.toHaveBeenCalled();
	});

	it('indexOf does not warn when nothing matches', () => {
		const arr = [proxy, 1];
		expect(arr.indexOf({})).toBe(-1);
		expect(mismatch).not.toHaveBeenCalled();
	});

	it('lastIndexOf behaves normally when found', () => {
		const arr = [1, 2, 3, 2];
		expect(arr.lastIndexOf(2)).toBe(3);
		expect(arr.lastIndexOf(2, 2)).toBe(1);
		expect(arr.lastIndexOf(9)).toBe(-1);
		expect(mismatch).not.toHaveBeenCalled();
	});

	it('lastIndexOf warns when the proxied value matches the item', () => {
		const arr = [1, proxy];
		expect(arr.lastIndexOf(raw)).toBe(-1);
		expect(mismatch).toHaveBeenCalledTimes(1);
		expect(mismatch).toHaveBeenCalledWith('array.lastIndexOf(...)');
	});

	it('lastIndexOf respects from_index when checking for mismatches', () => {
		const arr = [1, proxy];
		expect(arr.lastIndexOf(raw, 0)).toBe(-1);
		expect(mismatch).not.toHaveBeenCalled();

		const arr2 = [proxy, 1];
		expect(arr2.lastIndexOf(raw, 0)).toBe(-1);
		expect(mismatch).toHaveBeenCalledWith('array.lastIndexOf(...)');
	});

	it('includes behaves normally when found', () => {
		const arr = [1, 2, 3];
		expect(arr.includes(2)).toBe(true);
		expect(arr.includes(7)).toBe(false);
		expect(mismatch).not.toHaveBeenCalled();
	});

	it('includes warns when the proxied value matches the item', () => {
		const arr = [proxy];
		expect(arr.includes(raw)).toBe(false);
		expect(mismatch).toHaveBeenCalledTimes(1);
		expect(mismatch).toHaveBeenCalledWith('array.includes(...)');
	});

	it('includes does not warn when item is present directly', () => {
		const arr = [proxy];
		expect(arr.includes(proxy)).toBe(true);
		expect(mismatch).not.toHaveBeenCalled();
	});

	it('cleanup restores the original methods', () => {
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original_index_of);
		expect(Array.prototype.lastIndexOf).toBe(original_last_index_of);
		expect(Array.prototype.includes).toBe(original_includes);

		expect([proxy].indexOf(raw)).toBe(-1);
		expect(mismatch).not.toHaveBeenCalled();
	});

	it('calling init again does not stack patches', () => {
		init_array_prototype_warnings();
		init_array_prototype_warnings();

		expect([proxy].includes(raw)).toBe(false);
		expect(mismatch).toHaveBeenCalledTimes(1);

		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original_index_of);
		expect(Array.prototype.lastIndexOf).toBe(original_last_index_of);
		expect(Array.prototype.includes).toBe(original_includes);
	});
});
