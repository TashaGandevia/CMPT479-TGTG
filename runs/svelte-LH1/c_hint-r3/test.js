import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { proxies, warn } = vi.hoisted(() => ({
	proxies: new WeakMap(),
	warn: vi.fn()
}));

vi.mock('../packages/svelte/src/internal/client/warnings.js', () => ({
	state_proxy_equality_mismatch: warn
}));

vi.mock('../packages/svelte/src/internal/client/proxy.js', () => ({
	get_proxied_value: (value) => (proxies.has(value) ? proxies.get(value) : value)
}));

import { init_array_prototype_warnings } from '../packages/svelte/src/internal/client/dev/equality.js';

const original_index_of = Array.prototype.indexOf;
const original_last_index_of = Array.prototype.lastIndexOf;
const original_includes = Array.prototype.includes;

function restore() {
	if (typeof Array.__svelte_cleanup === 'function') {
		Array.__svelte_cleanup();
	}
	delete Array.__svelte_cleanup;
	Array.prototype.indexOf = original_index_of;
	Array.prototype.lastIndexOf = original_last_index_of;
	Array.prototype.includes = original_includes;
}

function make_proxy(raw) {
	const proxy = {};
	proxies.set(proxy, raw);
	return proxy;
}

describe('init_array_prototype_warnings', () => {
	beforeEach(() => {
		restore();
		warn.mockClear();
	});

	afterEach(() => {
		restore();
	});

	it('patches the array prototype methods and registers a cleanup', () => {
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
		init_array_prototype_warnings();
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original_index_of);
		expect(Array.prototype.lastIndexOf).toBe(original_last_index_of);
		expect(Array.prototype.includes).toBe(original_includes);
	});

	describe('indexOf', () => {
		it('returns the index and does not warn when the item is found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].indexOf(2)).toBe(1);
			expect(warn).not.toHaveBeenCalled();
		});

		it('returns -1 without warning when nothing matches', () => {
			init_array_prototype_warnings();
			const raw = {};
			expect([make_proxy({}), 5].indexOf(raw)).toBe(-1);
			expect(warn).not.toHaveBeenCalled();
		});

		it('warns when an element is a proxy of the searched item', () => {
			init_array_prototype_warnings();
			const raw = {};
			const arr = [1, make_proxy(raw)];
			expect(arr.indexOf(raw)).toBe(-1);
			expect(warn).toHaveBeenCalledTimes(1);
			expect(warn).toHaveBeenCalledWith('array.indexOf(...)');
		});

		it('warns only once even with multiple matching proxies', () => {
			init_array_prototype_warnings();
			const raw = {};
			const arr = [make_proxy(raw), make_proxy(raw)];
			arr.indexOf(raw);
			expect(warn).toHaveBeenCalledTimes(1);
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			const raw = {};
			const arr = [make_proxy(raw)];
			arr.indexOf(raw, 1);
			expect(warn).not.toHaveBeenCalled();
			arr.indexOf(raw, 0);
			expect(warn).toHaveBeenCalledTimes(1);
		});
	});

	describe('lastIndexOf', () => {
		it('returns the last index without warning when found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 1].lastIndexOf(1)).toBe(2);
			expect(warn).not.toHaveBeenCalled();
		});

		it('respects an explicit from_index', () => {
			init_array_prototype_warnings();
			expect([1, 2, 1].lastIndexOf(1, 1)).toBe(0);
		});

		it('returns -1 without warning when nothing matches', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].lastIndexOf(4)).toBe(-1);
			expect(warn).not.toHaveBeenCalled();
		});

		it('warns when an element is a proxy of the searched item', () => {
			init_array_prototype_warnings();
			const raw = {};
			const arr = [make_proxy(raw), 1];
			expect(arr.lastIndexOf(raw)).toBe(-1);
			expect(warn).toHaveBeenCalledTimes(1);
			expect(warn).toHaveBeenCalledWith('array.lastIndexOf(...)');
		});

		it('respects from_index when checking for mismatches', () => {
			init_array_prototype_warnings();
			const raw = {};
			const arr = [1, make_proxy(raw)];
			arr.lastIndexOf(raw, 0);
			expect(warn).not.toHaveBeenCalled();
			arr.lastIndexOf(raw, 1);
			expect(warn).toHaveBeenCalledTimes(1);
		});
	});

	describe('includes', () => {
		it('returns true without warning when found', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].includes(3)).toBe(true);
			expect(warn).not.toHaveBeenCalled();
		});

		it('keeps native NaN semantics', () => {
			init_array_prototype_warnings();
			expect([NaN].includes(NaN)).toBe(true);
		});

		it('returns false without warning when nothing matches', () => {
			init_array_prototype_warnings();
			expect([1, 2, 3].includes(9)).toBe(false);
			expect(warn).not.toHaveBeenCalled();
		});

		it('warns when an element is a proxy of the searched item', () => {
			init_array_prototype_warnings();
			const raw = {};
			const arr = [1, make_proxy(raw)];
			expect(arr.includes(raw)).toBe(false);
			expect(warn).toHaveBeenCalledTimes(1);
			expect(warn).toHaveBeenCalledWith('array.includes(...)');
		});
	});

	it('does not warn after cleanup', () => {
		init_array_prototype_warnings();
		Array.__svelte_cleanup();
		const raw = {};
		const arr = [make_proxy(raw)];
		expect(arr.indexOf(raw)).toBe(-1);
		expect(arr.includes(raw)).toBe(false);
		expect(arr.lastIndexOf(raw)).toBe(-1);
		expect(warn).not.toHaveBeenCalled();
	});
});
