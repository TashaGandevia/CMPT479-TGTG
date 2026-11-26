import { describe, it, expect } from 'vitest';
import {
	internal_set,
	source,
	mutable_source,
	old_values
} from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { DIRTY, CLEAN, DERIVED } from '../packages/svelte/src/internal/client/constants.js';

describe('internal_set', () => {
	it('returns the assigned value and updates source.v when value differs', () => {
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

	it('increments the write version when the value changes', () => {
		const s = source('a');
		const wv = s.wv;
		internal_set(s, 'b');
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('records the previous value in old_values', () => {
		const s = source(10);
		internal_set(s, 20);
		expect(old_values.get(s)).toBe(10);
	});

	it('does not touch old_values when value is equal', () => {
		const s = source(10);
		internal_set(s, 10);
		expect(old_values.has(s)).toBe(false);
	});

	it('handles undefined and null transitions', () => {
		const s = source(undefined);
		expect(internal_set(s, null)).toBe(null);
		expect(s.v).toBe(null);
		internal_set(s, undefined);
		expect(s.v).toBe(undefined);
	});

	it('treats a new object reference as a change for strict-equality sources', () => {
		const a = {};
		const b = {};
		const s = source(a);
		const wv = s.wv;
		internal_set(s, b);
		expect(s.v).toBe(b);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('does not change for the same object reference with strict-equality sources', () => {
		const a = {};
		const s = source(a);
		const wv = s.wv;
		internal_set(s, a);
		expect(s.wv).toBe(wv);
	});

	it('always treats objects as changed for mutable (safe_equals) sources', () => {
		const a = {};
		const s = mutable_source(a);
		const wv = s.wv;
		internal_set(s, a);
		expect(s.v).toBe(a);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('still treats equal primitives as unchanged for mutable sources', () => {
		const s = mutable_source(3);
		const wv = s.wv;
		internal_set(s, 3);
		expect(s.wv).toBe(wv);
	});

	it('marks derived reactions as dirty when the value changes', () => {
		const s = source(1);
		const reaction = { f: DERIVED | CLEAN, deps: [s], reactions: null, wv: 0 };
		s.reactions = [reaction];
		internal_set(s, 2);
		expect((reaction.f & DIRTY) !== 0).toBe(true);
	});

	it('does not mark reactions when the value is equal', () => {
		const s = source(1);
		const reaction = { f: DERIVED | CLEAN, deps: [s], reactions: null, wv: 0 };
		s.reactions = [reaction];
		internal_set(s, 1);
		expect((reaction.f & DIRTY) !== 0).toBe(false);
	});

	it('successive sets update the value each time', () => {
		const s = source(0);
		for (let i = 1; i <= 8; i++) {
			expect(internal_set(s, i)).toBe(i);
			expect(s.v).toBe(i);
		}
	});
});
