import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { mismatch } = vi.hoisted(() => ({ mismatch: vi.fn() }));

vi.mock('../packages/svelte/src/internal/client/warnings.js', () => ({
	state_proxy_equality_mismatch: mismatch
}));

vi.mock('../packages/svelte/src/internal/client/proxy.js', () => ({
	// fake "proxy": an object with a `raw` property stands for a proxy of that raw value
	get_proxied_value: (value) =>
		value !== null && typeof value === 'object' && 'raw' in value ? value.raw : value
}));

import { init_array_prototype_warnings } from '../packages/svelte/src/internal/client/dev/equality.js';

const original_index_of = Array.prototype.indexOf;
const original_last_index_of = Array.prototype.lastIndexOf;
const original_includes = Array.prototype.includes;

function restore() {
	if (Array.__svelte_cleanup) {
		Array.__svelte_cleanup();
	}
}

describe('init_array_prototype_warnings', () => {
	beforeEach(() => {
		restore();
		mismatch.mockClear();
	});

	afterEach(() => {
		restore();
	});

	it('returns undefined and patches the array prototype', () => {
		const result = init_array_prototype_warnings();
		expect(result).toBeUndefined();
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
		const raw = {};
		[{ raw }].indexOf(raw);
		expect(mismatch).toHaveBeenCalledTimes(1);

		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original_index_of);
		expect(Array.prototype.lastIndexOf).toBe(original_last_index_of);
		expect(Array.prototype.includes).toBe(original_includes);
	});

	describe('indexOf', () => {
		it('behaves normally when item is found', () => {
			init_array_prototype_warnings();
			const a = {};
			expect([1, a, 3].indexOf(a)).toBe(1);
			expect([1, 2, 3].indexOf(3)).toBe(2);
			expect(mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when item is absent', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].indexOf(5)).toBe(-1);
			expect(mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value equals the item', () => {
			init_array_prototype_warnings();
			const raw = {};
			expect([{ raw }].indexOf(raw)).toBe(-1);
			expect(mismatch).toHaveBeenCalledTimes(1);
			expect(mismatch).toHaveBeenCalledWith('array.indexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			const raw = {};
			expect([{ raw }, 1].indexOf(raw, 1)).toBe(-1);
			expect(mismatch).not.toHaveBeenCalled();
			expect([1, { raw }].indexOf(raw, 1)).toBe(-1);
			expect(mismatch).toHaveBeenCalledTimes(1);
		});
	});

	describe('lastIndexOf', () => {
		it('behaves normally when item is found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 1].lastIndexOf(1)).toBe(2);
			expect([1, 2, 1].lastIndexOf(1, 1)).toBe(0);
			expect(mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when item is absent', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].lastIndexOf(9)).toBe(-1);
			expect([].lastIndexOf(9)).toBe(-1);
			expect(mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value equals the item', () => {
			init_array_prototype_warnings();
			const raw = {};
			expect([1, { raw }].lastIndexOf(raw)).toBe(-1);
			expect(mismatch).toHaveBeenCalledTimes(1);
			expect(mismatch).toHaveBeenCalledWith('array.lastIndexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			const raw = {};
			expect([1, { raw }].lastIndexOf(raw, 0)).toBe(-1);
			expect(mismatch).not.toHaveBeenCalled();
			expect([{ raw }, 1].lastIndexOf(raw, 0)).toBe(-1);
			expect(mismatch).toHaveBeenCalledTimes(1);
		});
	});

	describe('includes', () => {
		it('behaves normally when item is found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].includes(2)).toBe(true);
			expect([NaN].includes(NaN)).toBe(true);
			expect(mismatch).not.toHaveBeenCalled();
		});

		it('returns false without warning when item is absent', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].includes(7)).toBe(false);
			expect(mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value equals the item', () => {
			init_array_prototype_warnings();
			const raw = {};
			expect([{ raw }].includes(raw)).toBe(false);
			expect(mismatch).toHaveBeenCalledTimes(1);
			expect(mismatch).toHaveBeenCalledWith('array.includes(...)');
		});

		it('warns only once per call', () => {
			init_array_prototype_warnings();
			const raw = {};
			expect([{ raw }, { raw }].includes(raw)).toBe(false);
			expect(mismatch).toHaveBeenCalledTimes(1);
		});
	});
});
