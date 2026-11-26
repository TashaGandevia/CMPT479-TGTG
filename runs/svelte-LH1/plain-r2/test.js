import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { calls } = vi.hoisted(() => ({ calls: [] }));

vi.mock('../packages/svelte/src/internal/client/warnings.js', () => ({
	state_proxy_equality_mismatch: (name) => {
		calls.push(name);
	}
}));

vi.mock('../packages/svelte/src/internal/client/proxy.js', () => ({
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
	delete Array.__svelte_cleanup;
	Array.prototype.indexOf = original_index_of;
	Array.prototype.lastIndexOf = original_last_index_of;
	Array.prototype.includes = original_includes;
}

// runs fn with patched prototype, always restoring afterwards, and returns the result
function with_patched(fn) {
	init_array_prototype_warnings();
	try {
		return fn();
	} finally {
		restore();
	}
}

describe('init_array_prototype_warnings', () => {
	beforeEach(() => {
		restore();
		calls.length = 0;
	});

	afterEach(() => {
		restore();
	});

	it('patches the array prototype methods and registers a cleanup function', () => {
		init_array_prototype_warnings();
		const result = {
			index_of: Array.prototype.indexOf !== original_index_of,
			last_index_of: Array.prototype.lastIndexOf !== original_last_index_of,
			includes: Array.prototype.includes !== original_includes,
			cleanup: typeof Array.__svelte_cleanup
		};
		restore();
		expect(result).toEqual({
			index_of: true,
			last_index_of: true,
			includes: true,
			cleanup: 'function'
		});
	});

	it('cleanup restores the original methods', () => {
		init_array_prototype_warnings();
		Array.__svelte_cleanup();
		expect(Array.prototype.indexOf).toBe(original_index_of);
		expect(Array.prototype.lastIndexOf).toBe(original_last_index_of);
		expect(Array.prototype.includes).toBe(original_includes);
	});

	it('does not stack patches when called multiple times', () => {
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
			const result = with_patched(() => [1, 2, 3].indexOf(2));
			expect(result).toBe(1);
			expect(calls).toEqual([]);
		});

		it('returns -1 and does not warn when item is genuinely missing', () => {
			const result = with_patched(() => [1, 2, 3].indexOf(5));
			expect(result).toBe(-1);
			expect(calls).toEqual([]);
		});

		it('warns when a proxied value in the array matches the item', () => {
			const raw = { a: 1 };
			const proxy = { raw };
			const result = with_patched(() => [proxy].indexOf(raw));
			expect(result).toBe(-1);
			expect(calls).toEqual(['array.indexOf(...)']);
		});

		it('respects from_index when searching for mismatches', () => {
			const raw = { a: 1 };
			const proxy = { raw };
			const result = with_patched(() => [proxy, 1].indexOf(raw, 1));
			expect(result).toBe(-1);
			expect(calls).toEqual([]);
		});

		it('warns only once per call', () => {
			const raw = { a: 1 };
			const result = with_patched(() => [{ raw }, { raw }].indexOf(raw));
			expect(result).toBe(-1);
			expect(calls).toEqual(['array.indexOf(...)']);
		});
	});

	describe('lastIndexOf', () => {
		it('returns the index and does not warn when found', () => {
			const result = with_patched(() => [1, 2, 3, 2].lastIndexOf(2));
			expect(result).toBe(3);
			expect(calls).toEqual([]);
		});

		it('returns -1 without warning when item is genuinely missing', () => {
			const result = with_patched(() => [1, 2, 3].lastIndexOf(9));
			expect(result).toBe(-1);
			expect(calls).toEqual([]);
		});

		it('warns when a proxied value matches the item', () => {
			const raw = { a: 1 };
			const result = with_patched(() => [1, { raw }].lastIndexOf(raw));
			expect(result).toBe(-1);
			expect(calls).toEqual(['array.lastIndexOf(...)']);
		});

		it('respects from_index', () => {
			const result = with_patched(() => [1, 2, 3, 2].lastIndexOf(2, 2));
			expect(result).toBe(1);
			expect(calls).toEqual([]);
		});

		it('does not warn when mismatching element is after from_index', () => {
			const raw = { a: 1 };
			const result = with_patched(() => [1, 2, { raw }].lastIndexOf(raw, 1));
			expect(result).toBe(-1);
			expect(calls).toEqual([]);
		});
	});

	describe('includes', () => {
		it('returns true and does not warn when found', () => {
			const result = with_patched(() => [1, 2, 3].includes(3));
			expect(result).toBe(true);
			expect(calls).toEqual([]);
		});

		it('returns false without warning when genuinely missing', () => {
			const result = with_patched(() => [1, 2, 3].includes(4));
			expect(result).toBe(false);
			expect(calls).toEqual([]);
		});

		it('warns when a proxied value matches the item', () => {
			const raw = { a: 1 };
			const result = with_patched(() => [{ raw }].includes(raw));
			expect(result).toBe(false);
			expect(calls).toEqual(['array.includes(...)']);
		});

		it('still finds NaN like the original', () => {
			const result = with_patched(() => [NaN].includes(NaN));
			expect(result).toBe(true);
			expect(calls).toEqual([]);
		});
	});
});
