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
	}
	Array.prototype.indexOf = original_index_of;
	Array.prototype.lastIndexOf = original_last_index_of;
	Array.prototype.includes = original_includes;
	delete Array.__svelte_cleanup;
}

describe('init_array_prototype_warnings', () => {
	beforeEach(() => {
		restore();
		w.state_proxy_equality_mismatch.mockClear();
	});

	afterEach(() => {
		restore();
	});

	it('patches the array prototype methods and registers a cleanup function', () => {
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

	it('calling init twice does not stack patches', () => {
		init_array_prototype_warnings();
		init_array_prototype_warnings();
		const raw = { a: 1 };
		const proxy = { __raw: raw };
		expect([proxy].indexOf(raw)).toBe(-1);
		expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);

		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original_index_of);
		expect(Array.prototype.lastIndexOf).toBe(original_last_index_of);
		expect(Array.prototype.includes).toBe(original_includes);
	});

	describe('indexOf', () => {
		it('returns the right index without warning when found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].indexOf(2)).toBe(1);
			expect([1, 2, 3].indexOf(1, 1)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('does not warn when the item is truly absent', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].indexOf(5)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value matches the raw item', () => {
			init_array_prototype_warnings();
			const raw = { a: 1 };
			const proxy = { __raw: raw };
			expect([proxy].indexOf(raw)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.indexOf(...)');
		});

		it('does not warn when the proxy is found by identity', () => {
			init_array_prototype_warnings();
			const proxy = { __raw: { a: 1 } };
			expect([proxy].indexOf(proxy)).toBe(0);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			const raw = {};
			const proxy = { __raw: raw };
			expect([proxy].indexOf(raw, 1)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
			expect([1, proxy].indexOf(raw, 1)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});
	});

	describe('lastIndexOf', () => {
		it('returns the right index without warning when found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 1].lastIndexOf(1)).toBe(2);
			expect([1, 2, 1].lastIndexOf(1, 0)).toBe(0);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('does not warn when the item is truly absent', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].lastIndexOf(9)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value matches the raw item', () => {
			init_array_prototype_warnings();
			const raw = {};
			const proxy = { __raw: raw };
			expect([1, proxy].lastIndexOf(raw)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.lastIndexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			const raw = {};
			const proxy = { __raw: raw };
			expect([5, proxy].lastIndexOf(raw, 0)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
			expect([proxy, 5].lastIndexOf(raw, 0)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});
	});

	describe('includes', () => {
		it('returns true without warning when found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].includes(2)).toBe(true);
			expect([NaN].includes(NaN)).toBe(true);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns false without warning when truly absent', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].includes(4)).toBe(false);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value matches the raw item', () => {
			init_array_prototype_warnings();
			const raw = {};
			const proxy = { __raw: raw };
			expect([proxy].includes(raw)).toBe(false);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.includes(...)');
		});
	});
});
