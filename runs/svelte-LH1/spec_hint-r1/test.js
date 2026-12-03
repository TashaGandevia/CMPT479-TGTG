import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../packages/svelte/src/internal/client/warnings.js', () => ({
	state_proxy_equality_mismatch: vi.fn()
}));

vi.mock('../packages/svelte/src/internal/client/proxy.js', () => ({
	get_proxied_value: (value) =>
		value !== null && typeof value === 'object' && '__target' in value ? value.__target : value
}));

import * as w from '../packages/svelte/src/internal/client/warnings.js';
import { init_array_prototype_warnings } from '../packages/svelte/src/internal/client/dev/equality.js';

const originals = {
	indexOf: Array.prototype.indexOf,
	lastIndexOf: Array.prototype.lastIndexOf,
	includes: Array.prototype.includes
};

function restore() {
	if (Array.__svelte_cleanup) {
		Array.__svelte_cleanup();
	}
	Array.prototype.indexOf = originals.indexOf;
	Array.prototype.lastIndexOf = originals.lastIndexOf;
	Array.prototype.includes = originals.includes;
}

describe('init_array_prototype_warnings', () => {
	beforeEach(() => {
		restore();
		w.state_proxy_equality_mismatch.mockClear();
	});

	afterEach(() => {
		restore();
	});

	it('returns undefined and patches the array prototype methods', () => {
		const result = init_array_prototype_warnings();
		expect(result).toBeUndefined();
		expect(Array.prototype.indexOf).not.toBe(originals.indexOf);
		expect(Array.prototype.lastIndexOf).not.toBe(originals.lastIndexOf);
		expect(Array.prototype.includes).not.toBe(originals.includes);
		expect(typeof Array.__svelte_cleanup).toBe('function');
	});

	it('cleanup restores the original methods', () => {
		init_array_prototype_warnings();
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(originals.indexOf);
		expect(Array.prototype.lastIndexOf).toBe(originals.lastIndexOf);
		expect(Array.prototype.includes).toBe(originals.includes);
	});

	it('calling init twice does not stack patches', () => {
		init_array_prototype_warnings();
		init_array_prototype_warnings();

		const target = {};
		const arr = [{ __target: target }];
		arr.indexOf(target);
		expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);

		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(originals.indexOf);
		expect(Array.prototype.lastIndexOf).toBe(originals.lastIndexOf);
		expect(Array.prototype.includes).toBe(originals.includes);
	});

	describe('indexOf', () => {
		it('returns the index and does not warn when found', () => {
			init_array_prototype_warnings();
			const item = {};
			expect([1, item, 3].indexOf(item)).toBe(1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when nothing matches', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].indexOf(4)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied element matches the raw item', () => {
			init_array_prototype_warnings();
			const target = {};
			const arr = [{ __target: target }];
			expect(arr.indexOf(target)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.indexOf(...)');
		});

		it('warns only once even with several matches', () => {
			init_array_prototype_warnings();
			const target = {};
			const arr = [{ __target: target }, { __target: target }];
			arr.indexOf(target);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			const target = {};
			const arr = [{ __target: target }];
			expect(arr.indexOf(target, 1)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});
	});

	describe('lastIndexOf', () => {
		it('returns the index and does not warn when found', () => {
			init_array_prototype_warnings();
			const item = {};
			expect([item, 2, item].lastIndexOf(item)).toBe(2);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when nothing matches', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].lastIndexOf(9)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied element matches the raw item', () => {
			init_array_prototype_warnings();
			const target = {};
			const arr = [1, { __target: target }];
			expect(arr.lastIndexOf(target)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.lastIndexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			const target = {};
			const arr = [1, { __target: target }];
			expect(arr.lastIndexOf(target, 0)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();

			const arr2 = [{ __target: target }, 1];
			expect(arr2.lastIndexOf(target, 0)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});
	});

	describe('includes', () => {
		it('returns true and does not warn when found', () => {
			init_array_prototype_warnings();
			const item = {};
			expect([item].includes(item)).toBe(true);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns false without warning when nothing matches', () => {
			init_array_prototype_warnings();
			expect([1, 2].includes(3)).toBe(false);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied element matches the raw item', () => {
			init_array_prototype_warnings();
			const target = {};
			const arr = [{ __target: target }];
			expect(arr.includes(target)).toBe(false);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.includes(...)');
		});

		it('still supports NaN lookups like the native method', () => {
			init_array_prototype_warnings();
			expect([NaN].includes(NaN)).toBe(true);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});
	});
});
