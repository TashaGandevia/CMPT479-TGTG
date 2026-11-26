import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../packages/svelte/src/internal/client/warnings.js', () => ({
	state_proxy_equality_mismatch: vi.fn()
}));

vi.mock('../packages/svelte/src/internal/client/proxy.js', () => ({
	get_proxied_value: (value) =>
		value && typeof value === 'object' && '__target' in value ? value.__target : value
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
		vi.mocked(w.state_proxy_equality_mismatch).mockClear();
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

	it('does not stack patches when called multiple times', () => {
		init_array_prototype_warnings();
		init_array_prototype_warnings();
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original_index_of);
		expect(Array.prototype.lastIndexOf).toBe(original_last_index_of);
		expect(Array.prototype.includes).toBe(original_includes);
	});

	describe('indexOf', () => {
		it('returns the index without warning when found', () => {
			const obj = {};
			expect([1, 2, obj].indexOf(obj)).toBe(2);
			expect([1, 2, 3].indexOf(2)).toBe(1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when nothing matches', () => {
			const obj = {};
			expect([1, 2, { __target: {} }].indexOf(obj)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value matches the item', () => {
			const obj = {};
			const arr = [1, { __target: obj }];
			expect(arr.indexOf(obj)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.indexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			const obj = {};
			const arr = [{ __target: obj }, 1];
			expect(arr.indexOf(obj, 1)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
			expect(arr.indexOf(obj, 0)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});
	});

	describe('lastIndexOf', () => {
		it('returns the index without warning when found', () => {
			expect([1, 2, 1].lastIndexOf(1)).toBe(2);
			expect([1, 2, 1].lastIndexOf(1, 1)).toBe(0);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when nothing matches', () => {
			expect([].lastIndexOf(1)).toBe(-1);
			expect([1, 2].lastIndexOf(3)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value matches the item', () => {
			const obj = {};
			const arr = [{ __target: obj }, 2];
			expect(arr.lastIndexOf(obj)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.lastIndexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			const obj = {};
			const arr = [1, { __target: obj }];
			expect(arr.lastIndexOf(obj, 0)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
			expect(arr.lastIndexOf(obj, 1)).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});
	});

	describe('includes', () => {
		it('returns true without warning when found', () => {
			const obj = {};
			expect([1, obj].includes(obj)).toBe(true);
			expect([NaN].includes(NaN)).toBe(true);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns false without warning when nothing matches', () => {
			expect([1, 2, 3].includes(4)).toBe(false);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value matches the item', () => {
			const obj = {};
			const arr = [{ __target: obj }];
			expect(arr.includes(obj)).toBe(false);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.includes(...)');
		});

		it('warns only once even with several matching entries', () => {
			const obj = {};
			const arr = [{ __target: obj }, { __target: obj }];
			expect(arr.includes(obj)).toBe(false);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		});
	});

	it('does not warn after cleanup', () => {
		const obj = {};
		Array.__svelte_cleanup();
		expect([{ __target: obj }].indexOf(obj)).toBe(-1);
		expect([{ __target: obj }].includes(obj)).toBe(false);
		expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
	});
});
