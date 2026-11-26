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

const original = {
	indexOf: Array.prototype.indexOf,
	lastIndexOf: Array.prototype.lastIndexOf,
	includes: Array.prototype.includes
};

function restore() {
	if (Array.__svelte_cleanup) {
		Array.__svelte_cleanup();
		delete Array.__svelte_cleanup;
	}
	Array.prototype.indexOf = original.indexOf;
	Array.prototype.lastIndexOf = original.lastIndexOf;
	Array.prototype.includes = original.includes;
}

describe('init_array_prototype_warnings', () => {
	beforeEach(() => {
		restore();
		w.state_proxy_equality_mismatch.mockClear();
	});

	afterEach(() => {
		restore();
	});

	it('patches the Array prototype methods and registers a cleanup function', () => {
		init_array_prototype_warnings();
		expect(Array.prototype.indexOf).not.toBe(original.indexOf);
		expect(Array.prototype.lastIndexOf).not.toBe(original.lastIndexOf);
		expect(Array.prototype.includes).not.toBe(original.includes);
		expect(typeof Array.__svelte_cleanup).toBe('function');
	});

	it('cleanup restores the original methods', () => {
		init_array_prototype_warnings();
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original.indexOf);
		expect(Array.prototype.lastIndexOf).toBe(original.lastIndexOf);
		expect(Array.prototype.includes).toBe(original.includes);
	});

	it('calling init twice does not stack patches (originals are restored by cleanup)', () => {
		init_array_prototype_warnings();
		init_array_prototype_warnings();
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original.indexOf);
		expect(Array.prototype.lastIndexOf).toBe(original.lastIndexOf);
		expect(Array.prototype.includes).toBe(original.includes);
	});

	describe('indexOf', () => {
		it('returns the normal result and does not warn when found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].indexOf(2)).toBe(1);
			expect([1, 2, 3, 2].indexOf(2, 2)).toBe(3);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('does not warn when nothing matches', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].indexOf(5)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when the proxied value of an element equals the item', () => {
			init_array_prototype_warnings();
			const raw = {};
			const arr = [{ __raw: raw }];
			expect(arr.indexOf(raw)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.indexOf(...)');
		});

		it('respects from_index when looking for mismatches', () => {
			init_array_prototype_warnings();
			const raw = {};
			const arr = [{ __raw: raw }, 1];
			arr.indexOf(raw, 1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
			arr.indexOf(raw, 0);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});
	});

	describe('lastIndexOf', () => {
		it('returns the normal result and does not warn when found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3, 2].lastIndexOf(2)).toBe(3);
			expect([1, 2, 3, 2].lastIndexOf(2, 2)).toBe(1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when nothing matches', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].lastIndexOf(9)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns on proxy mismatch', () => {
			init_array_prototype_warnings();
			const raw = {};
			const arr = [1, { __raw: raw }];
			expect(arr.lastIndexOf(raw)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.lastIndexOf(...)');
		});

		it('respects from_index when looking for mismatches', () => {
			init_array_prototype_warnings();
			const raw = {};
			const arr = [1, { __raw: raw }];
			arr.lastIndexOf(raw, 0);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
			arr.lastIndexOf(raw, 1);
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

		it('returns false without warning when nothing matches', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].includes(7)).toBe(false);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns on proxy mismatch and still returns false', () => {
			init_array_prototype_warnings();
			const raw = {};
			const arr = [{ __raw: raw }];
			expect(arr.includes(raw)).toBe(false);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.includes(...)');
		});

		it('warns at most once per call', () => {
			init_array_prototype_warnings();
			const raw = {};
			const arr = [{ __raw: raw }, { __raw: raw }];
			arr.includes(raw);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});
	});
});
