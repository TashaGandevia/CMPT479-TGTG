import { describe, it, expect } from 'vitest';
import {
	internal_set,
	source,
	old_values
} from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { safe_equals } from '../packages/svelte/src/internal/client/reactivity/equality.js';
import { DERIVED, CLEAN, DIRTY } from '../packages/svelte/src/internal/client/constants.js';

describe('internal_set', () => {
	it('returns the value passed in and updates source.v when value differs', () => {
		const s = source(1);
		const result = internal_set(s, 2);
		expect(result).toBe(2);
		expect(s.v).toBe(2);
	});

	it('returns the value and leaves the source untouched when value is equal', () => {
		const s = source(5);
		const wv = s.wv;
		const result = internal_set(s, 5);
		expect(result).toBe(5);
		expect(s.v).toBe(5);
		expect(s.wv).toBe(wv);
	});

	it('does not record an old value when nothing changes', () => {
		const s = source('a');
		old_values.delete(s);
		internal_set(s, 'a');
		expect(old_values.has(s)).toBe(false);
	});

	it('records the previous value in old_values when changing', () => {
		const s = source(1);
		internal_set(s, 2);
		expect(old_values.get(s)).toBe(1);
	});

	it('increments the write version on change', () => {
		const s = source(1);
		const before = s.wv;
		internal_set(s, 2);
		const after1 = s.wv;
		expect(after1).toBeGreaterThan(before);
		internal_set(s, 3);
		expect(s.wv).toBeGreaterThan(after1);
	});

	it('treats the same object as equal with default equality', () => {
		const obj = {};
		const s = source(obj);
		const wv = s.wv;
		internal_set(s, obj);
		expect(s.v).toBe(obj);
		expect(s.wv).toBe(wv);
	});

	it('treats the same object as changed when using safe_equals', () => {
		const obj = {};
		const s = source(obj);
		s.equals = safe_equals;
		const wv = s.wv;
		internal_set(s, obj);
		expect(s.v).toBe(obj);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('marks derived reactions as dirty when the source changes', () => {
		const s = source(1);
		const reaction = { f: DERIVED | CLEAN, deps: [s], reactions: null };
		s.reactions = [reaction];
		internal_set(s, 2);
		expect((reaction.f & DIRTY) !== 0).toBe(true);
	});

	it('does not mark reactions when the value is equal', () => {
		const s = source(1);
		const reaction = { f: DERIVED | CLEAN, deps: [s], reactions: null };
		s.reactions = [reaction];
		internal_set(s, 1);
		expect((reaction.f & DIRTY) !== 0).toBe(false);
		expect((reaction.f & CLEAN) !== 0).toBe(true);
	});

	it('handles undefined and null transitions', () => {
		const s = source(undefined);
		expect(internal_set(s, null)).toBe(null);
		expect(s.v).toBe(null);
		expect(internal_set(s, undefined)).toBe(undefined);
		expect(s.v).toBe(undefined);
	});
});
