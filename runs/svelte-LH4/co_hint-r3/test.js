import { describe, it, expect } from 'vitest';
import {
	source,
	mutable_source,
	internal_set,
	old_values
} from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { effect_root, render_effect } from '../packages/svelte/src/internal/client/reactivity/effects.js';
import { get } from '../packages/svelte/src/internal/client/runtime.js';
import { flushSync } from '../packages/svelte/src/internal/client/reactivity/batch.js';

describe('internal_set', () => {
	it('returns the value passed in when it differs from the current value', () => {
		const s = source(1);
		expect(internal_set(s, 2)).toBe(2);
	});

	it('returns the value passed in when it equals the current value', () => {
		const s = source(1);
		expect(internal_set(s, 1)).toBe(1);
	});

	it('updates source.v when the value differs', () => {
		const s = source(1);
		internal_set(s, 5);
		expect(s.v).toBe(5);
	});

	it('does not touch the write version when value is equal', () => {
		const s = source(1);
		const wv = s.wv;
		internal_set(s, 1);
		expect(s.v).toBe(1);
		expect(s.wv).toBe(wv);
	});

	it('does not record old value when value is equal', () => {
		const s = source('a');
		old_values.delete(s);
		internal_set(s, 'a');
		expect(old_values.has(s)).toBe(false);
	});

	it('increases the write version when value changes', () => {
		const s = source(1);
		const wv = s.wv;
		internal_set(s, 2);
		expect(s.wv).toBeGreaterThan(wv);
		const wv2 = s.wv;
		internal_set(s, 3);
		expect(s.wv).toBeGreaterThan(wv2);
	});

	it('records the previous value in old_values when not destroying an effect', () => {
		const s = source(10);
		internal_set(s, 20);
		expect(old_values.get(s)).toBe(10);
	});

	it('records the value before the most recent change on repeated sets', () => {
		const s = source(1);
		internal_set(s, 2);
		internal_set(s, 3);
		expect(s.v).toBe(3);
		expect(old_values.get(s)).toBe(2);
	});

	it('treats NaN as equal to NaN (no update)', () => {
		const s = source(NaN);
		const wv = s.wv;
		internal_set(s, NaN);
		expect(s.wv).toBe(wv);
	});

	it('updates when switching between objects', () => {
		const a = { x: 1 };
		const b = { x: 1 };
		const s = source(a);
		internal_set(s, b);
		expect(s.v).toBe(b);
	});

	it('does not update for the same object with a strict-equality source', () => {
		const a = {};
		const s = source(a);
		const wv = s.wv;
		internal_set(s, a);
		expect(s.wv).toBe(wv);
	});

	it('always updates for object values with a safe_equals (mutable) source', () => {
		const a = {};
		const s = mutable_source(a);
		const wv = s.wv;
		internal_set(s, a);
		expect(s.wv).toBeGreaterThan(wv);
		expect(s.v).toBe(a);
	});

	it('still treats primitives as equal for mutable sources', () => {
		const s = mutable_source(1);
		const wv = s.wv;
		internal_set(s, 1);
		expect(s.wv).toBe(wv);
	});

	it('reruns dependent render effects after a change is flushed', () => {
		const s = source(1);
		const seen = [];
		const destroy = effect_root(() => {
			render_effect(() => {
				seen.push(get(s));
			});
		});

		expect(seen).toEqual([1]);

		internal_set(s, 2);
		flushSync();

		expect(seen).toEqual([1, 2]);
		destroy();
	});

	it('does not rerun dependent effects when value is equal', () => {
		const s = source(1);
		let runs = 0;
		const destroy = effect_root(() => {
			render_effect(() => {
				get(s);
				runs++;
			});
		});

		expect(runs).toBe(1);

		internal_set(s, 1);
		flushSync();

		expect(runs).toBe(1);
		destroy();
	});
});
