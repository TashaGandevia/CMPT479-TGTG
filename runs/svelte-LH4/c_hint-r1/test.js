import { describe, it, expect } from 'vitest';
import {
	internal_set,
	source,
	mutable_source,
	old_values
} from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { CLEAN, DIRTY, DERIVED } from '../packages/svelte/src/internal/client/constants.js';

describe('internal_set', () => {
	it('returns the assigned value and updates source.v when the value differs', () => {
		const s = source(1);
		const result = internal_set(s, 2);
		expect(result).toBe(2);
		expect(s.v).toBe(2);
	});

	it('returns the value even when it is equal to the current one', () => {
		const s = source(5);
		const result = internal_set(s, 5);
		expect(result).toBe(5);
		expect(s.v).toBe(5);
	});

	it('does not bump the write version or record old value when value is equal', () => {
		const s = source('a');
		const wv = s.wv;
		old_values.delete(s);
		internal_set(s, 'a');
		expect(s.wv).toBe(wv);
		expect(old_values.has(s)).toBe(false);
	});

	it('records the previous value in old_values when changed', () => {
		const s = source(10);
		old_values.delete(s);
		internal_set(s, 20);
		expect(old_values.get(s)).toBe(10);
	});

	it('increments the write version on change', () => {
		const s = source(0);
		const before = s.wv;
		internal_set(s, 1);
		const after1 = s.wv;
		expect(after1).toBeGreaterThan(before);
		internal_set(s, 2);
		expect(s.wv).toBeGreaterThan(after1);
	});

	it('treats a same-object assignment as a change for sources using safe_equals', () => {
		const obj = {};
		const s = mutable_source(obj);
		const before = s.wv;
		internal_set(s, obj);
		expect(s.v).toBe(obj);
		expect(s.wv).toBeGreaterThan(before);
	});

	it('treats a same-primitive assignment as no change for mutable sources', () => {
		const s = mutable_source(3);
		const before = s.wv;
		internal_set(s, 3);
		expect(s.wv).toBe(before);
	});

	it('marks dependent derived reactions as dirty', () => {
		const s = source(1);
		const reaction = { f: DERIVED | CLEAN, reactions: null, deps: [s], wv: 0 };
		s.reactions = [reaction];
		internal_set(s, 2);
		expect((reaction.f & DIRTY) !== 0).toBe(true);
		expect((reaction.f & CLEAN) !== 0).toBe(false);
	});

	it('does not mark reactions when value is unchanged', () => {
		const s = source(1);
		const reaction = { f: DERIVED | CLEAN, reactions: null, deps: [s], wv: 0 };
		s.reactions = [reaction];
		internal_set(s, 1);
		expect((reaction.f & CLEAN) !== 0).toBe(true);
		expect((reaction.f & DIRTY) !== 0).toBe(false);
	});

	it('handles setting to undefined and null', () => {
		const s = source(1);
		expect(internal_set(s, undefined)).toBe(undefined);
		expect(s.v).toBe(undefined);
		expect(internal_set(s, null)).toBe(null);
		expect(s.v).toBe(null);
	});
});
