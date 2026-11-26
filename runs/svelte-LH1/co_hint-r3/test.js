import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { state_proxy_equality_mismatch, proxy_map } = vi.hoisted(() => ({
	state_proxy_equality_mismatch: vi.fn(),
	proxy_map: new WeakMap()
}));

vi.mock('../packages/svelte/src/internal/client/warnings.js', () => ({
	state_proxy_equality_mismatch
}));

vi.mock('../packages/svelte/src/internal/client/proxy.js', () => ({
	get_proxied_value: (value) => {
		if (typeof value === 'object' && value !== null && proxy_map.has(value)) {
			return proxy_map.get(value);
		}
		return value;
	}
}));

import { init_array_prototype_warnings } from '../packages/svelte/src/internal/client/dev/equality.js';

const original_index_of = Array.prototype.indexOf;
const original_last_index_of = Array.prototype.lastIndexOf;
const original_includes = Array.prototype.includes;

function restore() {
	if (Array.__svelte_cleanup) {
		Array.__svelte_cleanup();
		delete Array.__svelte_cleanup;
	}
	Array.prototype.indexOf = original_index_of;
	Array.prototype.lastIndexOf = original_last_index_of;
	Array.prototype.includes = original_includes;
}

function make_proxy(target) {
	const proxy = { __proxy_of: true };
	proxy_map.set(proxy, target);
	return proxy;
}

describe('init_array_prototype_warnings', () => {
	beforeEach(() => {
		restore();
		state_proxy_equality_mismatch.mockClear();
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

	it('cleanup restores the original methods', () => {
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original_index_of);
		expect(Array.prototype.lastIndexOf).toBe(original_last_index_of);
		expect(Array.prototype.includes).toBe(original_includes);
	});

	it('does not stack patches when called repeatedly', () => {
		restore();
		const spy_index_of = vi.fn(original_index_of);
		Array.prototype.indexOf = spy_index_of;
		init_array_prototype_warnings();
		init_array_prototype_warnings();
		init_array_prototype_warnings();

		expect([1, 2, 3].indexOf(2)).toBe(1);
		expect(spy_index_of).toHaveBeenCalledTimes(1);

		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(spy_index_of);
	});

	describe('indexOf', () => {
		it('returns correct results without warning when found', () => {
			const obj = {};
			expect([1, obj, 3].indexOf(obj)).toBe(1);
			expect([1, 2, 3].indexOf(3)).toBe(2);
			expect(state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when absent', () => {
			expect([1, 2, 3].indexOf(4)).toBe(-1);
			expect([make_proxy({})].indexOf({})).toBe(-1);
			expect(state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied element matches the item', () => {
			const target = {};
			const arr = [1, make_proxy(target)];
			expect(arr.indexOf(target)).toBe(-1);
			expect(state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(state_proxy_equality_mismatch).toHaveBeenCalledWith('array.indexOf(...)');
		});

		it('respects from_index when looking for mismatches', () => {
			const target = {};
			const arr = [make_proxy(target), 2];
			expect(arr.indexOf(target, 1)).toBe(-1);
			expect(state_proxy_equality_mismatch).not.toHaveBeenCalled();
			expect(arr.indexOf(target, 0)).toBe(-1);
			expect(state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});

		it('respects from_index for the result', () => {
			expect([1, 2, 1].indexOf(1, 1)).toBe(2);
		});
	});

	describe('lastIndexOf', () => {
		it('returns correct results without warning when found', () => {
			expect([1, 2, 1].lastIndexOf(1)).toBe(2);
			expect([1, 2, 3].lastIndexOf(2, 1)).toBe(1);
			expect(state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when absent, including empty arrays', () => {
			expect([1, 2, 3].lastIndexOf(4)).toBe(-1);
			expect([].lastIndexOf(1)).toBe(-1);
			expect(state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied element matches the item', () => {
			const target = {};
			const arr = [make_proxy(target), 2];
			expect(arr.lastIndexOf(target)).toBe(-1);
			expect(state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(state_proxy_equality_mismatch).toHaveBeenCalledWith('array.lastIndexOf(...)');
		});

		it('respects from_index when looking for mismatches', () => {
			const target = {};
			const arr = ['x', make_proxy(target)];
			expect(arr.lastIndexOf(target, 0)).toBe(-1);
			expect(state_proxy_equality_mismatch).not.toHaveBeenCalled();
			expect(arr.lastIndexOf(target, 1)).toBe(-1);
			expect(state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});
	});

	describe('includes', () => {
		it('returns true without warning when present', () => {
			expect([1, 2, 3].includes(2)).toBe(true);
			expect([NaN].includes(NaN)).toBe(true);
			expect(state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns false without warning when absent', () => {
			expect([1, 2, 3].includes(4)).toBe(false);
			expect(state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied element matches the item', () => {
			const target = {};
			const arr = [make_proxy(target)];
			expect(arr.includes(target)).toBe(false);
			expect(state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(state_proxy_equality_mismatch).toHaveBeenCalledWith('array.includes(...)');
		});

		it('respects from_index for the result', () => {
			expect([1, 2, 3].includes(1, 1)).toBe(false);
			expect([1, 2, 3].includes(3, 1)).toBe(true);
		});
	});
});
