import { describe, it, expect } from 'vitest';
import {
	internal_set,
	source,
	state,
	mutable_source,
	old_values
} from '../packages/svelte/src/internal/client/reactivity/sources.js';

describe('internal_set', () => {
	it('updates the value of the source when it differs', () => {
		const s = source(1);
		internal_set(s, 2);
		expect(s.v).toBe(2);
	});

	it('returns the value that was passed in when changed', () => {
		const s = source(1);
		expect(internal_set(s, 5)).toBe(5);
	});

	it('returns the passed value even when the source is considered equal', () => {
		const s = source(1);
		expect(internal_set(s, 1)).toBe(1);
		expect(s.v).toBe(1);
	});

	it('does not bump the write version when the value is equal', () => {
		const s = source('a');
		const wv = s.wv;
		internal_set(s, 'a');
		expect(s.wv).toBe(wv);
	});

	it('does not record old value when the value is equal', () => {
		const s = source(10);
		old_values.delete(s);
		internal_set(s, 10);
		expect(old_values.has(s)).toBe(false);
	});

	it('bumps the write version when the value changes', () => {
		const s = source(1);
		const wv = s.wv;
		internal_set(s, 2);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('write version keeps increasing across successive changes', () => {
		const s = source(0);
		internal_set(s, 1);
		const first = s.wv;
		internal_set(s, 2);
		expect(s.wv).toBeGreaterThan(first);
	});

	it('records the previous value in old_values', () => {
		const s = source(1);
		internal_set(s, 2);
		expect(old_values.get(s)).toBe(1);
	});

	it('records the most recent previous value on repeated sets', () => {
		const s = source(1);
		internal_set(s, 2);
		internal_set(s, 3);
		expect(s.v).toBe(3);
		expect(old_values.get(s)).toBe(2);
	});

	it('treats a different object reference as a change for strict equality sources', () => {
		const a = { x: 1 };
		const b = { x: 1 };
		const s = source(a);
		internal_set(s, b);
		expect(s.v).toBe(b);
	});

	it('does not change when the same object reference is set on a strict source', () => {
		const a = {};
		const s = source(a);
		const wv = s.wv;
		internal_set(s, a);
		expect(s.wv).toBe(wv);
		expect(s.v).toBe(a);
	});

	it('treats NaN as a change on a strict equality source (NaN !== NaN)', () => {
		const s = source(NaN);
		const wv = s.wv;
		internal_set(s, NaN);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('treats the same object as changed for mutable (safe_equals) sources', () => {
		const obj = { a: 1 };
		const s = mutable_source(obj);
		const wv = s.wv;
		internal_set(s, obj);
		expect(s.wv).toBeGreaterThan(wv);
		expect(s.v).toBe(obj);
	});

	it('does not change a mutable source when primitives are equal', () => {
		const s = mutable_source(3);
		const wv = s.wv;
		internal_set(s, 3);
		expect(s.wv).toBe(wv);
	});

	it('works with state() created sources', () => {
		const s = state(undefined);
		internal_set(s, 'hello');
		expect(s.v).toBe('hello');
		internal_set(s, undefined);
		expect(s.v).toBe(undefined);
	});

	it('can set null and undefined values', () => {
		const s = source(1);
		internal_set(s, null);
		expect(s.v).toBe(null);
		internal_set(s, undefined);
		expect(s.v).toBe(undefined);
	});
});
