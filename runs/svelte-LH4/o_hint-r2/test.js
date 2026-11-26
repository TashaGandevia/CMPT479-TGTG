import { describe, it, expect } from 'vitest';
import {
	source,
	mutable_source,
	internal_set,
	old_values
} from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { get } from '../packages/svelte/src/internal/client/runtime.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';

describe('internal_set', () => {
	it('updates the value of the source when it differs', () => {
		const s = source(1);
		internal_set(s, 2);
		expect(s.v).toBe(2);
		expect(get(s)).toBe(2);
	});

	it('returns the passed value when it changes', () => {
		const s = source(1);
		expect(internal_set(s, 5)).toBe(5);
	});

	it('returns the passed value even when the value is equal', () => {
		const s = source(1);
		expect(internal_set(s, 1)).toBe(1);
		expect(s.v).toBe(1);
	});

	it('does not bump the write version when value is equal', () => {
		const s = source('a');
		const wv = s.wv;
		internal_set(s, 'a');
		expect(s.wv).toBe(wv);
	});

	it('bumps the write version when value changes', () => {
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

	it('does not record in old_values when value is equal', () => {
		const s = source(10);
		internal_set(s, 10);
		expect(old_values.has(s)).toBe(false);
	});

	it('treats a different object as a change for strict-equality sources', () => {
		const a = {};
		const b = {};
		const s = source(a);
		const wv = s.wv;
		internal_set(s, b);
		expect(s.v).toBe(b);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('does not change when the same object is set on a strict-equality source', () => {
		const a = {};
		const s = source(a);
		const wv = s.wv;
		internal_set(s, a);
		expect(s.wv).toBe(wv);
	});

	it('treats the same object as a change for mutable sources (safe_equals)', () => {
		const obj = { x: 1 };
		const s = mutable_source(obj);
		const wv = s.wv;
		internal_set(s, obj);
		expect(s.wv).toBeGreaterThan(wv);
		expect(s.v).toBe(obj);
	});

	it('allows setting undefined and null', () => {
		const s = source(1);
		internal_set(s, undefined);
		expect(s.v).toBe(undefined);
		internal_set(s, null);
		expect(s.v).toBe(null);
	});

	it('marks dependent deriveds as dirty so they recompute', () => {
		const s = source(1);
		const d = derived(() => get(s) * 2);
		expect(get(d)).toBe(2);
		internal_set(s, 5);
		expect(get(d)).toBe(10);
	});

	it('does not recompute dependent deriveds when value is equal', () => {
		const s = source(1);
		let runs = 0;
		const d = derived(() => {
			runs++;
			return get(s) * 2;
		});
		expect(get(d)).toBe(2);
		expect(runs).toBe(1);
		internal_set(s, 1);
		expect(get(d)).toBe(2);
		expect(runs).toBe(1);
	});
});
