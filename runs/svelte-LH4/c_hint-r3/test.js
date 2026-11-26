import { describe, it, expect } from 'vitest';
import { internal_set, source, old_values } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { get } from '../packages/svelte/src/internal/client/runtime.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';

describe('internal_set', () => {
	it('returns the value that was passed in', () => {
		const s = source(1);
		expect(internal_set(s, 2)).toBe(2);
	});

	it('updates the source value when different', () => {
		const s = source(1);
		internal_set(s, 5);
		expect(s.v).toBe(5);
		expect(get(s)).toBe(5);
	});

	it('returns the value and leaves the source untouched when the value is equal', () => {
		const s = source(1);
		const wv = s.wv;
		const result = internal_set(s, 1);
		expect(result).toBe(1);
		expect(s.v).toBe(1);
		expect(s.wv).toBe(wv);
		expect(old_values.has(s)).toBe(false);
	});

	it('increments the write version on change', () => {
		const s = source(1);
		const before = s.wv;
		internal_set(s, 2);
		expect(s.wv).toBeGreaterThan(before);
	});

	it('records the old value in old_values', () => {
		const s = source('a');
		internal_set(s, 'b');
		expect(old_values.get(s)).toBe('a');
	});

	it('treats different object references as changes', () => {
		const a = {};
		const b = {};
		const s = source(a);
		const before = s.wv;
		internal_set(s, b);
		expect(s.v).toBe(b);
		expect(s.wv).toBeGreaterThan(before);
	});

	it('does not change when the same object reference is set', () => {
		const a = {};
		const s = source(a);
		const before = s.wv;
		internal_set(s, a);
		expect(s.wv).toBe(before);
	});

	it('marks dependent deriveds dirty so they recompute', () => {
		const s = source(1);
		const d = derived(() => get(s) * 2);
		expect(get(d)).toBe(2);
		internal_set(s, 5);
		expect(get(d)).toBe(10);
	});

	it('does not recompute deriveds when the value is equal', () => {
		const s = source(1);
		let runs = 0;
		const d = derived(() => {
			runs++;
			return get(s) + 1;
		});
		expect(get(d)).toBe(2);
		expect(runs).toBe(1);
		internal_set(s, 1);
		expect(get(d)).toBe(2);
		expect(runs).toBe(1);
	});

	it('handles undefined and null transitions', () => {
		const s = source(undefined);
		internal_set(s, null);
		expect(s.v).toBeNull();
		internal_set(s, undefined);
		expect(s.v).toBeUndefined();
	});
});
