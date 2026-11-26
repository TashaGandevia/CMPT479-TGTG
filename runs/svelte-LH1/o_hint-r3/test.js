import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../packages/svelte/src/internal/client/warnings.js', () => ({
	state_proxy_equality_mismatch: vi.fn()
}));

vi.mock('../packages/svelte/src/internal/client/proxy.js', () => ({
	get_proxied_value: (value) =>
		value !== null && typeof value === 'object' && '__raw' in value ? value.__raw : value
}));

import * as w from '../packages/svelte/src/internal/client/warnings.js';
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

describe('init_array_prototype_warnings', () => {
	beforeEach(() => {
		restore();
		w.state_proxy_equality_mismatch.mockClear();
	});

	afterEach(() => {
		restore();
	});

	it('patches indexOf, lastIndexOf and includes and registers a cleanup', () => {
		init_array_prototype_warnings();
		expect(Array.prototype.indexOf).not.toBe(original_index_of);
		expect(Array.prototype.lastIndexOf).not.toBe(original_last_index_of);
		expect(Array.prototype.includes).not.toBe(original_includes);
		expect(typeof Array.__svelte_cleanup).toBe('function');
	});

	it('cleanup restores the original methods', () => {
		init_array_prototype_warnings();
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original_index_of);
		expect(Array.prototype.lastIndexOf).toBe(original_last_index_of);
		expect(Array.prototype.includes).toBe(original_includes);
	});

	it('calling init repeatedly does not stack patches', () => {
		init_array_prototype_warnings();
		init_array_prototype_warnings();
		init_array_prototype_warnings();
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original_index_of);
		expect(Array.prototype.lastIndexOf).toBe(original_last_index_of);
		expect(Array.prototype.includes).toBe(original_includes);
	});

	describe('indexOf', () => {
		it('returns the right index without warning when found', () => {
			init_array_prototype_warnings();
			const arr = [1, 2, 3];
			expect(arr.indexOf(2)).toBe(1);
			expect(arr.indexOf(3, 1)).toBe(2);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when not found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].indexOf(5)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied version of the item is in the array', () => {
			init_array_prototype_warnings();
			const raw = { a: 1 };
			const arr = [{ __raw: raw }];
			expect(arr.indexOf(raw)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.indexOf(...)');
		});

		it('only warns once even with multiple matches', () => {
			init_array_prototype_warnings();
			const raw = { a: 1 };
			const arr = [{ __raw: raw }, { __raw: raw }];
			arr.indexOf(raw);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});

		it('respects from_index when scanning for mismatches', () => {
			init_array_prototype_warnings();
			const raw = { a: 1 };
			const arr = [{ __raw: raw }, 1];
			expect(arr.indexOf(raw, 1)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
			expect(arr.indexOf(raw, 0)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});
	});

	describe('lastIndexOf', () => {
		it('returns the right index without warning when found', () => {
			init_array_prototype_warnings();
			const arr = [1, 2, 1];
			expect(arr.lastIndexOf(1)).toBe(2);
			expect(arr.lastIndexOf(1, 1)).toBe(0);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when not found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].lastIndexOf(9)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied version of the item is in the array', () => {
			init_array_prototype_warnings();
			const raw = { a: 1 };
			const arr = [1, { __raw: raw }];
			expect(arr.lastIndexOf(raw)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.lastIndexOf(...)');
		});

		it('respects from_index when scanning for mismatches', () => {
			init_array_prototype_warnings();
			const raw = { a: 1 };
			const arr = [1, { __raw: raw }];
			expect(arr.lastIndexOf(raw, 0)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
			const arr2 = [{ __raw: raw }, 1];
			expect(arr2.lastIndexOf(raw, 0)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});

		it('works on an empty array', () => {
			init_array_prototype_warnings();
			expect([].lastIndexOf(1)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});
	});

	describe('includes', () => {
		it('returns true without warning when found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].includes(2)).toBe(true);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns false without warning when not found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].includes(7)).toBe(false);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied version of the item is in the array', () => {
			init_array_prototype_warnings();
			const raw = { a: 1 };
			const arr = [{ __raw: raw }];
			expect(arr.includes(raw)).toBe(false);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.includes(...)');
		});

		it('handles NaN like native includes', () => {
			init_array_prototype_warnings();
			expect([NaN].includes(NaN)).toBe(true);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});
	});

	it('does not warn after cleanup', () => {
		init_array_prototype_warnings();
		Array.__svelte_cleanup();
		const raw = {};
		const arr = [{ __raw: raw }];
		arr.indexOf(raw);
		arr.lastIndexOf(raw);
		arr.includes(raw);
		expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
	});
});
