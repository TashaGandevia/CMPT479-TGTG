import { describe, it, expect } from 'vitest';
import {
	source,
	internal_set,
	old_values
} from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { CLEAN, DIRTY, DERIVED } from '../packages/svelte/src/internal/client/constants.js';

describe('internal_set', () => {
	it('returns the value that was passed in', () => {
		const s = source(1);
		expect(internal_set(s, 2)).toBe(2);
	});

	it('returns the value even when it equals the current value', () => {
		const s = source(5);
		expect(internal_set(s, 5)).toBe(5);
	});

	it('updates the source value when it differs', () => {
		const s = source(1);
		internal_set(s, 42);
		expect(s.v).toBe(42);
	});

	it('works with object values (reference equality)', () => {
		const a = { x: 1 };
		const b = { x: 1 };
		const s = source(a);

		internal_set(s, a);
		expect(s.v).toBe(a);

		internal_set(s, b);
		expect(s.v).toBe(b);
	});

	it('does not bump the write version when value is unchanged', () => {
		const s = source('a');
		const wv = s.wv;
		internal_set(s, 'a');
		expect(s.wv).toBe(wv);
		expect(s.v).toBe('a');
	});

	it('does not record old values when value is unchanged', () => {
		const s = source('a');
		internal_set(s, 'a');
		expect(old_values.has(s)).toBe(false);
	});

	it('bumps the write version when value changes', () => {
		const s = source(1);
		const wv = s.wv;
		internal_set(s, 2);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('write version keeps increasing across successive writes', () => {
		const s = source(1);
		internal_set(s, 2);
		const first = s.wv;
		internal_set(s, 3);
		expect(s.wv).toBeGreaterThan(first);
	});

	it('records the previous value in old_values', () => {
		const s = source(1);
		internal_set(s, 2);
		expect(old_values.get(s)).toBe(1);
	});

	it('overwrites the recorded old value on subsequent writes', () => {
		const s = source(1);
		internal_set(s, 2);
		internal_set(s, 3);
		expect(old_values.get(s)).toBe(2);
		expect(s.v).toBe(3);
	});

	it('marks derived reactions as dirty/maybe dirty-affected', () => {
		const s = source(1);
		// a minimal fake derived reaction that is clean
		const reaction = { f: DERIVED | CLEAN, deps: [s], reactions: null, wv: 0 };
		s.reactions = [reaction];

		internal_set(s, 2);

		// the reaction must no longer be clean
		expect(reaction.f & CLEAN).toBe(0);
	});

	it('does not touch reactions when value is unchanged', () => {
		const s = source(1);
		const reaction = { f: DERIVED | CLEAN, deps: [s], reactions: null, wv: 0 };
		s.reactions = [reaction];

		internal_set(s, 1);

		expect(reaction.f & CLEAN).not.toBe(0);
		expect(reaction.f & DIRTY).toBe(0);
	});

	it('handles undefined and null transitions', () => {
		const s = source(undefined);
		internal_set(s, null);
		expect(s.v).toBe(null);
		internal_set(s, undefined);
		expect(s.v).toBe(undefined);
	});
});
