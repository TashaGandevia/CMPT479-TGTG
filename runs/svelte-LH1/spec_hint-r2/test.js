import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { warn_mock, proxied_mock } = vi.hoisted(() => ({
	warn_mock: vi.fn(),
	proxied_mock: vi.fn()
}));

vi.mock('../packages/svelte/src/internal/client/warnings.js', () => ({
	state_proxy_equality_mismatch: warn_mock
}));

vi.mock('../packages/svelte/src/internal/client/proxy.js', () => ({
	get_proxied_value: proxied_mock
}));

import { init_array_prototype_warnings } from '../packages/svelte/src/internal/client/dev/equality.js';

const original_index_of = Array.prototype.indexOf;
const original_last_index_of = Array.prototype.lastIndexOf;
const original_includes = Array.prototype.includes;

describe('init_array_prototype_warnings', () => {
	let target;
	let proxy;

	beforeEach(() => {
		warn_mock.mockClear();
		proxied_mock.mockReset();
		proxied_mock.mockImplementation((v) => (v && v.__t ? v.__t : v));
		target = { a: 1 };
		proxy = { __t: target };
	});

	afterEach(() => {
		if (Array.__svelte_cleanup) {
			Array.__svelte_cleanup();
			delete Array.__svelte_cleanup;
		}
		Array.prototype.indexOf = original_index_of;
		Array.prototype.lastIndexOf = original_last_index_of;
		Array.prototype.includes = original_includes;
	});

	it('returns undefined, patches the prototype and registers a cleanup', () => {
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

	it('calling twice does not stack patches', () => {
		init_array_prototype_warnings();
		init_array_prototype_warnings();
		[proxy].indexOf(target);
		expect(warn_mock).toHaveBeenCalledTimes(1);
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original_index_of);
		expect(Array.prototype.lastIndexOf).toBe(original_last_index_of);
		expect(Array.prototype.includes).toBe(original_includes);
	});

	describe('indexOf', () => {
		it('returns the right index without warning when found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].indexOf(2)).toBe(1);
			expect(warn_mock).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when there is no proxied match', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].indexOf(5)).toBe(-1);
			expect(warn_mock).not.toHaveBeenCalled();
		});

		it('warns when the unproxied value matches', () => {
			init_array_prototype_warnings();
			expect([proxy].indexOf(target)).toBe(-1);
			expect(warn_mock).toHaveBeenCalledTimes(1);
			expect(warn_mock).toHaveBeenCalledWith('array.indexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			expect([proxy, 'x'].indexOf(target, 1)).toBe(-1);
			expect(warn_mock).not.toHaveBeenCalled();
			expect([proxy, 'x'].indexOf(target, 0)).toBe(-1);
			expect(warn_mock).toHaveBeenCalledTimes(1);
		});
	});

	describe('lastIndexOf', () => {
		it('returns the right index without warning when found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3, 2].lastIndexOf(2)).toBe(3);
			expect([1, 2, 3].lastIndexOf(3)).toBe(2);
			expect(warn_mock).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when there is no proxied match', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].lastIndexOf(5)).toBe(-1);
			expect([].lastIndexOf(1)).toBe(-1);
			expect(warn_mock).not.toHaveBeenCalled();
		});

		it('warns when the unproxied value matches', () => {
			init_array_prototype_warnings();
			expect([1, proxy].lastIndexOf(target)).toBe(-1);
			expect(warn_mock).toHaveBeenCalledTimes(1);
			expect(warn_mock).toHaveBeenCalledWith('array.lastIndexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			expect(['x', proxy].lastIndexOf(target, 0)).toBe(-1);
			expect(warn_mock).not.toHaveBeenCalled();
			expect(['x', proxy].lastIndexOf(target, 1)).toBe(-1);
			expect(warn_mock).toHaveBeenCalledTimes(1);
		});
	});

	describe('includes', () => {
		it('returns true without warning when found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].includes(2)).toBe(true);
			expect([NaN].includes(NaN)).toBe(true);
			expect(warn_mock).not.toHaveBeenCalled();
		});

		it('returns false without warning when there is no proxied match', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].includes(5)).toBe(false);
			expect(warn_mock).not.toHaveBeenCalled();
		});

		it('warns when the unproxied value matches', () => {
			init_array_prototype_warnings();
			expect([proxy].includes(target)).toBe(false);
			expect(warn_mock).toHaveBeenCalledTimes(1);
			expect(warn_mock).toHaveBeenCalledWith('array.includes(...)');
		});

		it('warns only once even with multiple matches', () => {
			init_array_prototype_warnings();
			expect([proxy, proxy].includes(target)).toBe(false);
			expect(warn_mock).toHaveBeenCalledTimes(1);
		});
	});
});
