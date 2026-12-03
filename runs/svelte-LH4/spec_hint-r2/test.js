import { describe, it, expect } from 'vitest';
import {
	internal_set,
	source,
	mutable_source,
	old_values
} from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { DERIVED, CLEAN, DIRTY } from '../packages/svelte/src/internal/client/constants.js';

describe('internal_set', () => {
	it('updates the value and returns it when the value differs', () => {
		const s = source(1);
		const result = internal_set(s, 2);
		expect(result).toBe(2);
		expect(s.v).toBe(2);
	});

	it('returns the value and leaves the source untouched when equal', () => {
		const s = source(5);
		const wv = s.wv;
		const result = internal_set(s, 5);
		expect(result).toBe(5);
		expect(s.v).toBe(5);
		expect(s.wv).toBe(wv);
		expect(old_values.has(s)).toBe(false);
	});

	it('records the previous value in old_values', () => {
		const s = source('a');
		internal_set(s, 'b');
		expect(old_values.get(s)).toBe('a');
		expect(s.v).toBe('b');
	});

	it('increases the write version on change', () => {
		const s = source(0);
		const before = s.wv;
		internal_set(s, 1);
		const after1 = s.wv;
		expect(after1).toBeGreaterThan(before);
		internal_set(s, 2);
		expect(s.wv).toBeGreaterThan(after1);
	});

	it('treats NaN as equal to NaN for regular sources', () => {
		const s = source(NaN);
		const wv = s.wv;
		internal_set(s, NaN);
		expect(s.wv).toBe(wv);
	});

	it('always updates mutable sources when assigned an object (safe_equals)', () => {
		const obj = { a: 1 };
		const s = mutable_source(obj);
		const wv = s.wv;
		internal_set(s, obj);
		expect(s.wv).toBeGreaterThan(wv);
		expect(s.v).toBe(obj);
	});

	it('does not set set_during_effect when no effect is active', () => {
		const s = source(1);
		internal_set(s, 2);
		expect(s.set_during_effect).toBeFalsy();
	});

	it('marks derived reactions as dirty', () => {
		const s = source(1);
		const reaction = { f: DERIVED | CLEAN, reactions: null, deps: [s] };
		s.reactions = [reaction];
		internal_set(s, 2);
		expect((reaction.f & DIRTY) !== 0).toBe(true);
	});

	it('handles undefined and null transitions', () => {
		const s = source(undefined);
		expect(internal_set(s, null)).toBe(null);
		expect(s.v).toBe(null);
		expect(old_values.get(s)).toBe(undefined);
		expect(internal_set(s, undefined)).toBe(undefined);
		expect(s.v).toBe(undefined);
		expect(old_values.get(s)).toBe(null);
	});
});
