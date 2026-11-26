import { describe, it, expect } from 'vitest';
import { source, increment, old_values } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { get } from '../packages/svelte/src/internal/client/runtime.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';

describe('increment', () => {
	it('increases the source value by 1', () => {
		const s = source(0);
		increment(s);
		expect(s.v).toBe(1);
	});

	it('increments repeatedly', () => {
		const s = source(5);
		increment(s);
		increment(s);
		increment(s);
		expect(s.v).toBe(8);
	});

	it('works with negative and fractional numbers', () => {
		const a = source(-1);
		increment(a);
		expect(a.v).toBe(0);

		const b = source(0.5);
		increment(b);
		expect(b.v).toBe(1.5);
	});

	it('returns undefined', () => {
		const s = source(0);
		expect(increment(s)).toBeUndefined();
	});

	it('bumps the write version of the source', () => {
		const s = source(0);
		const before = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(before);
	});

	it('is readable through get()', () => {
		const s = source(10);
		increment(s);
		expect(get(s)).toBe(11);
	});

	it('does not affect other sources', () => {
		const a = source(1);
		const b = source(1);
		increment(a);
		expect(a.v).toBe(2);
		expect(b.v).toBe(1);
	});

	it('causes dependent deriveds to recompute', () => {
		const s = source(1);
		const d = derived(() => get(s) * 2);
		expect(get(d)).toBe(2);
		increment(s);
		expect(get(d)).toBe(4);
		increment(s);
		expect(get(d)).toBe(6);
	});

	it('follows JS "+ 1" semantics for non-numeric values', () => {
		const s = source('1');
		increment(s);
		expect(s.v).toBe('11');
	});
});
