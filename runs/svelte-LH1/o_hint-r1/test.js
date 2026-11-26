import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { proxies } = vi.hoisted(() => ({ proxies: new WeakMap() }));

vi.mock('../packages/svelte/src/internal/client/warnings.js', () => ({
	state_proxy_equality_mismatch: vi.fn()
}));

vi.mock('../packages/svelte/src/internal/client/proxy.js', () => ({
	get_proxied_value: (value) => {
		if (typeof value === 'object' && value !== null && proxies.has(value)) {
			return proxies.get(value);
		}
		return value;
	}
}));

import * as w from '../packages/svelte/src/internal/client/warnings.js';
import { init_array_prototype_warnings } from '../packages/svelte/src/internal/client/dev/equality.js';

const original_index_of = Array.prototype.indexOf;
const original_last_index_of = Array.prototype.lastIndexOf;
const original_includes = Array.prototype.includes;

function make_pair() {
	const target = { a: 1 };
	const proxy = { fake: true };
	proxies.set(proxy, target);
	return { target, proxy };
}

describe('init_array_prototype_warnings', () => {
	beforeEach(() => {
		if (Array.__svelte_cleanup) Array.__svelte_cleanup();
		w.state_proxy_equality_mismatch.mockClear();
	});

	afterEach(() => {
		if (Array.__svelte_cleanup) Array.__svelte_cleanup();
		Array.prototype.indexOf = original_index_of;
		Array.prototype.lastIndexOf = original_last_index_of;
		Array.prototype.includes = original_includes;
	});

	it('patches the array prototype methods', () => {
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

	it('does not stack patches when called repeatedly', () => {
		init_array_prototype_warnings();
		init_array_prototype_warnings();
		const { target, proxy } = make_pair();
		const result = [proxy].indexOf(target);
		expect(result).toBe(-1);
		expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original_index_of);
	});

	describe('indexOf', () => {
		it('returns the index and does not warn when found', () => {
			init_array_prototype_warnings();
			const arr = [1, 2, 3];
			const result = arr.indexOf(2);
			expect(result).toBe(1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when not found', () => {
			init_array_prototype_warnings();
			const { target } = make_pair();
			const result = [1, 2, {}].indexOf(target);
			expect(result).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value matches the item', () => {
			init_array_prototype_warnings();
			const { target, proxy } = make_pair();
			const result = [1, proxy].indexOf(target);
			expect(result).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.indexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			const { target, proxy } = make_pair();
			const result = [proxy, 1].indexOf(target, 1);
			expect(result).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('passes from_index to the original', () => {
			init_array_prototype_warnings();
			const result = [1, 2, 1].indexOf(1, 1);
			expect(result).toBe(2);
		});
	});

	describe('lastIndexOf', () => {
		it('returns the index and does not warn when found', () => {
			init_array_prototype_warnings();
			const result = [1, 2, 1].lastIndexOf(1);
			expect(result).toBe(2);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when not found', () => {
			init_array_prototype_warnings();
			const { target } = make_pair();
			const result = [1, 2].lastIndexOf(target);
			expect(result).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value matches the item', () => {
			init_array_prototype_warnings();
			const { target, proxy } = make_pair();
			const result = [1, proxy].lastIndexOf(target);
			expect(result).toBe(-1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.lastIndexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			const { target, proxy } = make_pair();
			const result = [1, proxy].lastIndexOf(target, 0);
			expect(result).toBe(-1);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('respects from_index when searching', () => {
			init_array_prototype_warnings();
			const result = [1, 2, 1].lastIndexOf(1, 1);
			expect(result).toBe(0);
		});
	});

	describe('includes', () => {
		it('returns true and does not warn when found', () => {
			init_array_prototype_warnings();
			const result = [1, 2, 3].includes(2);
			expect(result).toBe(true);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('returns false without warning when not found', () => {
			init_array_prototype_warnings();
			const { target } = make_pair();
			const result = [1, 2].includes(target);
			expect(result).toBe(false);
			expect(w.state_proxy_equality_mismatch).not.toHaveBeenCalled();
		});

		it('warns when a proxied value matches the item', () => {
			init_array_prototype_warnings();
			const { target, proxy } = make_pair();
			const result = [proxy].includes(target);
			expect(result).toBe(false);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
			expect(w.state_proxy_equality_mismatch).toHaveBeenCalledWith('array.includes(...)');
		});

		it('passes from_index to the original', () => {
			init_array_prototype_warnings();
			const result = [1, 2, 3].includes(1, 1);
			expect(result).toBe(false);
		});
	});

	it('warns only once per call even with multiple matches', () => {
		init_array_prototype_warnings();
		const { target, proxy } = make_pair();
		const proxy2 = { fake: 2 };
		proxies.set(proxy2, target);
		[proxy, proxy2].includes(target);
		expect(w.state_proxy_equality_mismatch).toHaveBeenCalledTimes(1);
	});
});
