import { describe, it, expect } from 'vitest';
import { source, internal_set, old_values } from '../packages/svelte/src/internal/client/reactivity/sources.js';

describe('internal_set', () => {
	it('returns the value that was passed in when it differs from the current one', () => {
		const s = source(1);
		expect(internal_set(s, 2)).toBe(2);
	});

	it('updates source.v when the value changes', () => {
		const s = source(1);
		internal_set(s, 5);
		expect(s.v).toBe(5);
	});

	it('returns the value and leaves source.v untouched when the value is equal', () => {
		const s = source(3);
		expect(internal_set(s, 3)).toBe(3);
		expect(s.v).toBe(3);
	});

	it('does not touch the write version when the value is equal', () => {
		const s = source('a');
		const wv = s.wv;
		internal_set(s, 'a');
		expect(s.wv).toBe(wv);
	});

	it('increments the write version when the value changes', () => {
		const s = source(0);
		const wv = s.wv;
		internal_set(s, 1);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('gives each change a larger write version than the previous one', () => {
		const s = source(0);
		internal_set(s, 1);
		const first = s.wv;
		internal_set(s, 2);
		expect(s.wv).toBeGreaterThan(first);
	});

	it('records the old value in old_values when the value changes', () => {
		const s = source('old');
		internal_set(s, 'new');
		expect(old_values.has(s)).toBe(true);
		expect(old_values.get(s)).toBe('old');
	});

	it('does not record anything in old_values when the value is equal', () => {
		const s = source(10);
		internal_set(s, 10);
		expect(old_values.has(s)).toBe(false);
	});

	it('treats a different object reference as a change for strict-equality sources', () => {
		const a = {};
		const b = {};
		const s = source(a);
		expect(internal_set(s, b)).toBe(b);
		expect(s.v).toBe(b);
	});

	it('does not change when the same object reference is set', () => {
		const a = {};
		const s = source(a);
		const wv = s.wv;
		internal_set(s, a);
		expect(s.v).toBe(a);
		expect(s.wv).toBe(wv);
	});

	it('can handle undefined and null transitions', () => {
		const s = source(undefined);
		expect(internal_set(s, null)).toBe(null);
		expect(s.v).toBe(null);
		expect(internal_set(s, undefined)).toBe(undefined);
		expect(s.v).toBe(undefined);
	});

	it('keeps the latest value after several consecutive sets', () => {
		const s = source(0);
		for (let i = 1; i <= 10; i++) {
			expect(internal_set(s, i)).toBe(i);
		}
		expect(s.v).toBe(10);
	});
});
