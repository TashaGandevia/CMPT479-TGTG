import { describe, it, expect, beforeEach } from 'vitest';
import {
	source,
	mutable_source,
	internal_set,
	old_values
} from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { DERIVED, CLEAN, DIRTY } from '../packages/svelte/src/internal/client/constants.js';

describe('internal_set', () => {
	beforeEach(() => {
		old_values.clear();
	});

	it('returns the value and updates source.v when the value differs', () => {
		const s = source(1);
		const result = internal_set(s, 2);
		expect(result).toBe(2);
		expect(s.v).toBe(2);
	});

	it('returns the value and leaves the source untouched when the value is equal', () => {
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
	});

	it('increments the write version on change', () => {
		const s = source(0);
		const before = s.wv;
		internal_set(s, 1);
		const after = s.wv;
		expect(after).toBeGreaterThan(before);
		internal_set(s, 2);
		expect(s.wv).toBeGreaterThan(after);
	});

	it('does not change the write version when equal', () => {
		const s = source(NaN);
		const before = s.wv;
		// NaN is considered equal to NaN by the strict equality function
		internal_set(s, NaN);
		expect(s.wv).toBe(before);
	});

	it('treats the same object as equal for plain sources', () => {
		const obj = { a: 1 };
		const s = source(obj);
		const wv = s.wv;
		internal_set(s, obj);
		expect(s.wv).toBe(wv);
		expect(old_values.has(s)).toBe(false);
	});

	it('treats the same object as changed for mutable (safe_equals) sources', () => {
		const obj = { a: 1 };
		const s = mutable_source(obj);
		const wv = s.wv;
		internal_set(s, obj);
		expect(s.wv).toBeGreaterThan(wv);
		expect(s.v).toBe(obj);
		expect(old_values.get(s)).toBe(obj);
	});

	it('marks derived reactions as dirty when the value changes', () => {
		const s = source(1);
		const reaction = {
			f: DERIVED | CLEAN,
			deps: null,
			reactions: null,
			v: undefined,
			wv: 0
		};
		s.reactions = [reaction];

		internal_set(s, 2);

		expect(reaction.f & DIRTY).not.toBe(0);
		expect(reaction.f & CLEAN).toBe(0);
	});

	it('does not touch reactions when the value is equal', () => {
		const s = source(1);
		const reaction = {
			f: DERIVED | CLEAN,
			deps: null,
			reactions: null,
			v: undefined,
			wv: 0
		};
		s.reactions = [reaction];

		internal_set(s, 1);

		expect(reaction.f & CLEAN).not.toBe(0);
		expect(reaction.f & DIRTY).toBe(0);
	});

	it('does not record update tracking info when there is no active effect', () => {
		const s = source(1);
		internal_set(s, 2);
		expect(s.updated ?? null).toBeNull();
	});

	it('updates repeatedly, keeping only the latest old value', () => {
		const s = source(1);
		internal_set(s, 2);
		internal_set(s, 3);
		expect(s.v).toBe(3);
		expect(old_values.get(s)).toBe(2);
	});
});
