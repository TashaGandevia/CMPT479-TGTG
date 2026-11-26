import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../packages/svelte/src/internal/client/warnings.js', () => ({
	state_proxy_equality_mismatch: vi.fn()
}));

vi.mock('../packages/svelte/src/internal/client/proxy.js', () => ({
	get_proxied_value: (v) => (v !== null && v !== undefined && v.__raw !== undefined ? v.__raw : v)
}));

import * as w from '../packages/svelte/src/internal/client/warnings.js';
import { init_array_prototype_warnings } from '../packages/svelte/src/internal/client/dev/equality.js';

const original_indexOf = Array.prototype.indexOf;
const original_lastIndexOf = Array.prototype.lastIndexOf;
const original_includes = Array.prototype.includes;

function restore() {
	if (Array.__svelte_cleanup) {
		Array.__svelte_cleanup();
		delete Array.__svelte_cleanup;
	}
	Array.prototype.indexOf = original_indexOf;
	Array.prototype.lastIndexOf = original_lastIndexOf;
	Array.prototype.includes = original_includes;
}

describe('init_array_prototype_warnings', () => {
	beforeEach(() => {
		restore();
		vi.mocked(w.state_proxy_equality_mismatch).mockClear();
		init_array_prototype_warnings();
	});

	afterEach(() => {
		restore();
	});

	it('patches the array prototype methods and registers a cleanup', () => {
		expect(Array.prototype.indexOf).not.toBe(original_indexOf);
		expect(Array.prototype.lastIndexOf).not.toBe(original_lastIndexOf);
		expect(Array.prototype.includes).not.toBe(original_includes);
		expect(typeof Array.__svelte_cleanup).toBe('function');
	});

	it('cleanup restores the original methods', () => {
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

	describe('indexOf', () => {
		it('returns correct results without warning when item is found', () => {
			expect([1, 2, 3].indexOf(2)).toBe(1);
			expect([1, 2, 3].indexOf(3, 1)).toBe(2);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when item is truly absent', () => {
			expect([1, 2, 3].indexOf(5)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied element matches the raw item', () => {
			const target = {};
			const proxy = { __raw: target };
			expect([proxy].indexOf(target)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.indexOf(...)');
		});

		it('only warns once even with multiple matches', () => {
			const target = {};
			expect([{ __raw: target }, { __raw: target }].indexOf(target)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});

		it('respects from_index when checking for mismatches', () => {
			const target = {};
			expect([{ __raw: target }, 1].indexOf(target, 1)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});
	});

	describe('lastIndexOf', () => {
		it('returns correct results without warning when found', () => {
			expect([1, 2, 1].lastIndexOf(1)).toBe(2);
			expect([1, 2, 1].lastIndexOf(1, 1)).toBe(0);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when absent', () => {
			expect([1, 2, 3].lastIndexOf(9)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied element matches the raw item', () => {
			const target = {};
			expect([1, { __raw: target }].lastIndexOf(target)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.lastIndexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			const target = {};
			expect([1, { __raw: target }].lastIndexOf(target, 0)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();

			expect([{ __raw: target }, 1].lastIndexOf(target, 0)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});
	});

	describe('includes', () => {
		it('returns true without warning when found', () => {
			expect([1, 2, 3].includes(2)).toBe(true);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns false without warning when absent', () => {
			expect([1, 2, 3].includes(7)).toBe(false);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied element matches the raw item', () => {
			const target = {};
			expect([{ __raw: target }].includes(target)).toBe(false);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.includes(...)');
		});

		it('still honours from_index for the result', () => {
			expect([1, 2, 3].includes(1, 1)).toBe(false);
		});
	});
});
