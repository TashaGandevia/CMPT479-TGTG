import { describe, it, expect } from 'vitest';
import * as sources from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { get } from '../packages/svelte/src/internal/client/runtime.js';

const { source, old_values } = sources;

// internal_set is the function under test; fall back to `set` (which delegates to it) if not exported
const internal_set = sources.internal_set ?? ((s, v) => sources.set(s, v));

describe('internal_set', () => {
	it('returns the value that was passed in', () => {
		const s = source(1);
		expect(internal_set(s, 2)).toBe(2);
	});

	it('returns the value even if it is equal to the current one', () => {
		const s = source(1);
		expect(internal_set(s, 1)).toBe(1);
		expect(s.v).toBe(1);
	});

	it('updates the source value when it differs', () => {
		const s = source(1);
		internal_set(s, 5);
		expect(s.v).toBe(5);
	});

	it('increments the write version when the value changes', () => {
		const s = source(1);
		const before = s.wv;
		internal_set(s, 2);
		expect(s.wv).toBeGreaterThan(before);
	});

	it('does not touch the write version when the value is equal', () => {
		const s = source(1);
		const before = s.wv;
		internal_set(s, 1);
		expect(s.wv).toBe(before);
	});

	it('records the old value in old_values on change', () => {
		const s = source('a');
		internal_set(s, 'b');
		expect(old_values.get(s)).toBe('a');
	});

	it('does not record in old_values when value is unchanged', () => {
		const s = source('a');
		internal_set(s, 'a');
		expect(old_values.has(s)).toBe(false);
	});

	it('treats a different object reference as a change', () => {
		const a = {};
		const b = {};
		const s = source(a);
		internal_set(s, b);
		expect(s.v).toBe(b);
	});

	it('treats the same object reference as no change', () => {
		const a = {};
		const s = source(a);
		const before = s.wv;
		internal_set(s, a);
		expect(s.v).toBe(a);
		expect(s.wv).toBe(before);
	});

	it('handles undefined and null transitions', () => {
		const s = source(undefined);
		internal_set(s, null);
		expect(s.v).toBe(null);
		internal_set(s, undefined);
		expect(s.v).toBe(undefined);
	});

	it('causes dependent deriveds to recompute', () => {
		const s = source(1);
		const d = derived(() => s.v * 2);
		expect(get(d)).toBe(2);
		internal_set(s, 5);
		expect(get(d)).toBe(10);
	});

	it('keeps dependent deriveds cached when the value is unchanged', () => {
		const s = source(1);
		let runs = 0;
		const d = derived(() => {
			runs++;
			return s.v + 1;
		});
		expect(get(d)).toBe(2);
		expect(runs).toBe(1);
		internal_set(s, 1);
		expect(get(d)).toBe(2);
		expect(runs).toBe(1);
	});
});
