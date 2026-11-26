import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../packages/svelte/src/internal/client/warnings.js', () => ({
	state_proxy_equality_mismatch: vi.fn()
}));

vi.mock('../packages/svelte/src/internal/client/proxy.js', () => ({
	get_proxied_value: vi.fn((v) => (v !== null && typeof v === 'object' && '__raw' in v ? v.__raw : v))
}));

import * as w from '../packages/svelte/src/internal/client/warnings.js';
import { init_array_prototype_warnings } from '../packages/svelte/src/internal/client/dev/equality.js';

describe('init_array_prototype_warnings', () => {
	const original = {
		indexOf: Array.prototype.indexOf,
		lastIndexOf: Array.prototype.lastIndexOf,
		includes: Array.prototype.includes
	};

	beforeEach(() => {
		// @ts-ignore
		delete Array.__svelte_cleanup;
		Array.prototype.indexOf = original.indexOf;
		Array.prototype.lastIndexOf = original.lastIndexOf;
		Array.prototype.includes = original.includes;
		w.state_proxy_equality_mismatch.mockClear();
	});

	afterEach(() => {
		// @ts-ignore
		delete Array.__svelte_cleanup;
		Array.prototype.indexOf = original.indexOf;
		Array.prototype.lastIndexOf = original.lastIndexOf;
		Array.prototype.includes = original.includes;
	});

	it('patches the array prototype methods and registers a cleanup', () => {
		init_array_prototype_warnings();
		expect(Array.prototype.indexOf).not.toBe(original.indexOf);
		expect(Array.prototype.lastIndexOf).not.toBe(original.lastIndexOf);
		expect(Array.prototype.includes).not.toBe(original.includes);
		// @ts-ignore
		expect(typeof Array.__svelte_cleanup).toBe('function');
	});

	it('cleanup restores the original methods', () => {
		init_array_prototype_warnings();
		// @ts-ignore
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original.indexOf);
		expect(Array.prototype.lastIndexOf).toBe(original.lastIndexOf);
		expect(Array.prototype.includes).toBe(original.includes);
	});

	it('calling init twice does not stack patches', () => {
		init_array_prototype_warnings();
		init_array_prototype_warnings();
		const obj = {};
		const arr = [{ __raw: obj }];
		w.state_proxy_equality_mismatch.mockClear();
		arr.indexOf(obj);
		expect(w.state_proxy_equality_mismatch.mock.calls.length).toBe(1);

		// @ts-ignore
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original.indexOf);
		expect(Array.prototype.lastIndexOf).toBe(original.lastIndexOf);
		expect(Array.prototype.includes).toBe(original.includes);
	});

	describe('indexOf', () => {
		it('returns the right index without warning when found', () => {
			init_array_prototype_warnings();
			const obj = {};
			expect([1, obj, 3].indexOf(obj)).toBe(1);
			expect([1, 2, 3].indexOf(3, 1)).toBe(2);
			expect(w.state_proxy_equality_mismatch.mock.calls.length).toBe(0);
		});

		it('returns -1 without warning when there is no match', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].indexOf(5)).toBe(-1);
			expect(w.state_proxy_equality_mismatch.mock.calls.length).toBe(0);
		});

		it('warns when a proxied value equals the item', () => {
			init_array_prototype_warnings();
			const obj = {};
			const arr = [{ __raw: obj }];
			expect(arr.indexOf(obj)).toBe(-1);
			expect(w.state_proxy_equality_mismatch.mock.calls.length).toBe(1);
			expect(w.state_proxy_equality_mismatch.mock.calls[0][0]).toBe('array.indexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			const obj = {};
			const arr = [{ __raw: obj }];
			expect(arr.indexOf(obj, 1)).toBe(-1);
			expect(w.state_proxy_equality_mismatch.mock.calls.length).toBe(0);
		});
	});

	describe('lastIndexOf', () => {
		it('returns the right index without warning when found', () => {
			init_array_prototype_warnings();
			const obj = {};
			expect([obj, 2, obj, 4].lastIndexOf(obj)).toBe(2);
			expect([1, 2, 1].lastIndexOf(1, 1)).toBe(0);
			expect(w.state_proxy_equality_mismatch.mock.calls.length).toBe(0);
		});

		it('returns -1 without warning when there is no match', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].lastIndexOf(9)).toBe(-1);
			expect(w.state_proxy_equality_mismatch.mock.calls.length).toBe(0);
		});

		it('warns when a proxied value equals the item', () => {
			init_array_prototype_warnings();
			const obj = {};
			const arr = [1, { __raw: obj }];
			expect(arr.lastIndexOf(obj)).toBe(-1);
			expect(w.state_proxy_equality_mismatch.mock.calls.length).toBe(1);
			expect(w.state_proxy_equality_mismatch.mock.calls[0][0]).toBe('array.lastIndexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			const obj = {};
			const arr = [1, { __raw: obj }];
			expect(arr.lastIndexOf(obj, 0)).toBe(-1);
			expect(w.state_proxy_equality_mismatch.mock.calls.length).toBe(0);
		});
	});

	describe('includes', () => {
		it('returns true without warning when found', () => {
			init_array_prototype_warnings();
			const obj = {};
			expect([1, obj].includes(obj)).toBe(true);
			expect(w.state_proxy_equality_mismatch.mock.calls.length).toBe(0);
		});

		it('returns false without warning when there is no match', () => {
			init_array_prototype_warnings();
			expect([1, 2].includes(3)).toBe(false);
			expect(w.state_proxy_equality_mismatch.mock.calls.length).toBe(0);
		});

		it('warns when a proxied value equals the item', () => {
			init_array_prototype_warnings();
			const obj = {};
			const arr = [{ __raw: obj }];
			expect(arr.includes(obj)).toBe(false);
			expect(w.state_proxy_equality_mismatch.mock.calls.length).toBe(1);
			expect(w.state_proxy_equality_mismatch.mock.calls[0][0]).toBe('array.includes(...)');
		});
	});
});
