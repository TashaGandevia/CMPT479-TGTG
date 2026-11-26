import { describe, it, expect } from 'vitest';
import {
	source,
	internal_set,
	old_values
} from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { get } from '../packages/svelte/src/internal/client/runtime.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';

describe('internal_set', () => {
	it('updates the source value and returns the new value', () => {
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

	it('does not bump the write version when the value is unchanged', () => {
		const s = source('a');
		const wv = s.wv;
		internal_set(s, 'a');
		expect(s.wv).toBe(wv);
	});

	it('bumps the write version when the value changes', () => {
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

	it('does not record anything in old_values when value is unchanged', () => {
		const s = source(10);
		internal_set(s, 10);
		expect(old_values.has(s)).toBe(false);
	});

	it('treats the same object reference as equal but a different object as changed', () => {
		const obj = { a: 1 };
		const s = source(obj);
		const wv = s.wv;
		internal_set(s, obj);
		expect(s.wv).toBe(wv);

		const other = { a: 1 };
		internal_set(s, other);
		expect(s.v).toBe(other);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('treats NaN as changed since it uses strict equality', () => {
		const s = source(NaN);
		const wv = s.wv;
		internal_set(s, NaN);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('invalidates dependent deriveds', () => {
		const s = source(1);
		const d = derived(() => get(s) * 2);
		expect(get(d)).toBe(2);

		internal_set(s, 5);
		expect(get(d)).toBe(10);

		internal_set(s, 7);
		expect(get(d)).toBe(14);
	});

	it('does not change derived results when set to an equal value', () => {
		const s = source(3);
		let runs = 0;
		const d = derived(() => {
			runs++;
			return get(s) + 1;
		});
		expect(get(d)).toBe(4);
		const before = runs;

		internal_set(s, 3);
		expect(get(d)).toBe(4);
		expect(runs).toBe(before);
	});
});
