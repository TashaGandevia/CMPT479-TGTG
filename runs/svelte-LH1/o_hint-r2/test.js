import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { mismatch } = vi.hoisted(() => ({ mismatch: vi.fn() }));

vi.mock('../packages/svelte/src/internal/client/warnings.js', () => ({
	state_proxy_equality_mismatch: mismatch
}));

vi.mock('../packages/svelte/src/internal/client/proxy.js', () => ({
	get_proxied_value: (v) =>
		v !== null && typeof v === 'object' && '__target' in v ? v.__target : v
}));

import { init_array_prototype_warnings } from '../packages/svelte/src/internal/client/dev/equality.js';

const original_indexOf = Array.prototype.indexOf;
const original_lastIndexOf = Array.prototype.lastIndexOf;
const original_includes = Array.prototype.includes;

function proxy_of(target) {
	return { __target: target };
}

describe('init_array_prototype_warnings', () => {
	beforeEach(() => {
		mismatch.mockClear();
		init_array_prototype_warnings();
		mismatch.mockClear();
	});

	afterEach(() => {
		if (Array.__svelte_cleanup) {
			Array.__svelte_cleanup();
		}
		delete Array.__svelte_cleanup;
		Array.prototype.indexOf = original_indexOf;
		Array.prototype.lastIndexOf = original_lastIndexOf;
		Array.prototype.includes = original_includes;
	});

	it('patches the array prototype methods', () => {
		expect(Array.prototype.indexOf).not.toBe(original_indexOf);
		expect(Array.prototype.lastIndexOf).not.toBe(original_lastIndexOf);
		expect(Array.prototype.includes).not.toBe(original_includes);
		expect(typeof Array.__svelte_cleanup).toBe('function');
	});

	describe('indexOf', () => {
		it('returns the index and does not warn when found', () => {
			const a = {};
			const arr = [1, a, 3];
			expect(arr.indexOf(a)).toBe(1);
			expect(arr.indexOf(3)).toBe(2);
			expect(mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when there is no proxied match', () => {
			const arr = [1, 2, proxy_of({})];
			expect(arr.indexOf(5)).toBe(-1);
			expect(mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value matches the item but strict search fails', () => {
			const target = {};
			const arr = [1, proxy_of(target)];
			expect(arr.indexOf(target)).toBe(-1);
			expect(mismatch).toHaveBeenCalledTimes(1);
			expect(mismatch).toHaveBeenCalledWith('array.indexOf(...)');
		});

		it('warns only once even with multiple matches', () => {
			const target = {};
			const arr = [proxy_of(target), proxy_of(target)];
			arr.indexOf(target);
			expect(mismatch).toHaveBeenCalledTimes(1);
		});

		it('respects from_index when checking for mismatches', () => {
			const target = {};
			const arr = [proxy_of(target), 1];
			expect(arr.indexOf(target, 1)).toBe(-1);
			expect(mismatch).not.toHaveBeenCalled();
			expect(arr.indexOf(target, 0)).toBe(-1);
			expect(mismatch).toHaveBeenCalledTimes(1);
		});
	});

	describe('lastIndexOf', () => {
		it('returns the index and does not warn when found', () => {
			const a = {};
			const arr = [a, 2, a];
			expect(arr.lastIndexOf(a)).toBe(2);
			expect(arr.lastIndexOf(a, 1)).toBe(0);
			expect(mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when nothing matches', () => {
			const arr = [1, 2, proxy_of({})];
			expect(arr.lastIndexOf(9)).toBe(-1);
			expect(mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value matches the item', () => {
			const target = {};
			const arr = [1, proxy_of(target), 3];
			expect(arr.lastIndexOf(target)).toBe(-1);
			expect(mismatch).toHaveBeenCalledTimes(1);
			expect(mismatch).toHaveBeenCalledWith('array.lastIndexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			const target = {};
			const arr = [1, proxy_of(target)];
			expect(arr.lastIndexOf(target, 0)).toBe(-1);
			expect(mismatch).not.toHaveBeenCalled();
			expect(arr.lastIndexOf(target, 1)).toBe(-1);
			expect(mismatch).toHaveBeenCalledTimes(1);
		});
	});

	describe('includes', () => {
		it('returns true and does not warn when found', () => {
			const a = {};
			const arr = [1, a];
			expect(arr.includes(a)).toBe(true);
			expect(arr.includes(1)).toBe(true);
			expect(mismatch).not.toHaveBeenCalled();
		});

		it('returns false without warning when nothing matches', () => {
			const arr = [1, proxy_of({})];
			expect(arr.includes(7)).toBe(false);
			expect(mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value matches the item', () => {
			const target = {};
			const arr = [proxy_of(target)];
			expect(arr.includes(target)).toBe(false);
			expect(mismatch).toHaveBeenCalledTimes(1);
			expect(mismatch).toHaveBeenCalledWith('array.includes(...)');
		});

		it('still handles NaN like the native includes', () => {
			expect([NaN].includes(NaN)).toBe(true);
			expect(mismatch).not.toHaveBeenCalled();
		});
	});

	describe('cleanup', () => {
		it('restores the original methods', () => {
			Array.__svelte_cleanup();
			expect(Array.prototype.indexOf).toBe(original_indexOf);
			expect(Array.prototype.lastIndexOf).toBe(original_lastIndexOf);
			expect(Array.prototype.includes).toBe(original_includes);
		});

		it('does not stack patches when called repeatedly', () => {
			init_array_prototype_warnings();
			init_array_prototype_warnings();
			Array.__svelte_cleanup();
			expect(Array.prototype.indexOf).toBe(original_indexOf);
			expect(Array.prototype.lastIndexOf).toBe(original_lastIndexOf);
			expect(Array.prototype.includes).toBe(original_includes);
		});

		it('only warns once per call after repeated initialization', () => {
			init_array_prototype_warnings();
			init_array_prototype_warnings();
			mismatch.mockClear();
			const target = {};
			[proxy_of(target)].includes(target);
			expect(mismatch).toHaveBeenCalledTimes(1);
		});
	});
});
