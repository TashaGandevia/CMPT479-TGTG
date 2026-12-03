import { describe, it, expect } from 'vitest';
import {
	internal_set,
	source,
	mutable_source,
	old_values
} from '../packages/svelte/src/internal/client/reactivity/sources.js';

describe('internal_set', () => {
	it('returns the assigned value and updates source.v when the value differs', () => {
		const s = source(1);
		const result = internal_set(s, 2);
		expect(result).toBe(2);
		expect(s.v).toBe(2);
	});

	it('increments the write version when the value changes', () => {
		const s = source(1);
		const before = s.wv;
		internal_set(s, 2);
		const after = s.wv;
		expect(after).toBeGreaterThan(before);
		internal_set(s, 3);
		expect(s.wv).toBeGreaterThan(after);
	});

	it('does not change the source or its write version when the value is equal', () => {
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
		internal_set(s, 'c');
		expect(old_values.get(s)).toBe('b');
	});

	it('treats a new object as changed for strict equality sources', () => {
		const a = { x: 1 };
		const b = { x: 1 };
		const s = source(a);
		const wv = s.wv;
		internal_set(s, b);
		expect(s.v).toBe(b);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('treats the same object as unchanged for strict equality sources', () => {
		const a = { x: 1 };
		const s = source(a);
		const wv = s.wv;
		internal_set(s, a);
		expect(s.v).toBe(a);
		expect(s.wv).toBe(wv);
	});

	it('treats the same object as changed for mutable (safe_equals) sources', () => {
		const a = { x: 1 };
		const s = mutable_source(a);
		const wv = s.wv;
		const result = internal_set(s, a);
		expect(result).toBe(a);
		expect(s.v).toBe(a);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('does not mark set_during_effect when there is no active effect', () => {
		const s = source(0);
		internal_set(s, 1);
		expect(s.set_during_effect).toBeFalsy();
	});

	it('handles setting to undefined and null', () => {
		const s = source(1);
		expect(internal_set(s, undefined)).toBe(undefined);
		expect(s.v).toBe(undefined);
		expect(internal_set(s, null)).toBe(null);
		expect(s.v).toBe(null);
	});
});
