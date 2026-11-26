import { describe, it, expect } from 'vitest';
import {
	internal_set,
	source,
	mutable_source,
	old_values
} from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { get } from '../packages/svelte/src/internal/client/runtime.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';

describe('internal_set', () => {
	it('updates the value and returns it when the value differs', () => {
		const s = source(1);
		const result = internal_set(s, 2);
		expect(result).toBe(2);
		expect(s.v).toBe(2);
	});

	it('returns the given value and leaves the source untouched when equal', () => {
		const s = source(5);
		const wv = s.wv;
		const result = internal_set(s, 5);
		expect(result).toBe(5);
		expect(s.v).toBe(5);
		expect(s.wv).toBe(wv);
	});

	it('increments the write version when the value changes', () => {
		const s = source('a');
		const wv = s.wv;
		internal_set(s, 'b');
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('records the old value in old_values', () => {
		const s = source(10);
		internal_set(s, 20);
		expect(old_values.get(s)).toBe(10);
	});

	it('does not record anything in old_values when value is equal', () => {
		const s = source(10);
		internal_set(s, 10);
		expect(old_values.has(s)).toBe(false);
	});

	it('treats different object references as changes', () => {
		const a = {};
		const b = {};
		const s = source(a);
		internal_set(s, b);
		expect(s.v).toBe(b);
	});

	it('mutable sources (safe_equals) treat the same object as changed', () => {
		const obj = { x: 1 };
		const s = mutable_source(obj);
		const wv = s.wv;
		const result = internal_set(s, obj);
		expect(result).toBe(obj);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('mutable sources do not change for equal primitives', () => {
		const s = mutable_source(3);
		const wv = s.wv;
		internal_set(s, 3);
		expect(s.wv).toBe(wv);
	});

	it('marks dependent deriveds so they recompute', () => {
		const s = source(1);
		const d = derived(() => get(s) * 2);
		expect(get(d)).toBe(2);
		internal_set(s, 5);
		expect(get(d)).toBe(10);
	});

	it('handles setting undefined and null values', () => {
		const s = source(1);
		expect(internal_set(s, undefined)).toBe(undefined);
		expect(s.v).toBe(undefined);
		expect(internal_set(s, null)).toBe(null);
		expect(s.v).toBe(null);
	});

	it('successive sets keep increasing write versions', () => {
		const s = source(0);
		internal_set(s, 1);
		const first = s.wv;
		internal_set(s, 2);
		expect(s.wv).toBeGreaterThan(first);
		expect(s.v).toBe(2);
	});
});
