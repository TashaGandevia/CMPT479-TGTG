import { describe, it, expect } from 'vitest';
import { increment, source } from '../packages/svelte/src/internal/client/reactivity/sources.js';

describe('increment', () => {
	it('increments a source from 0 to 1', () => {
		const s = source(0);
		increment(s);
		expect(s.v).toBe(1);
	});

	it('increments repeatedly', () => {
		const s = source(0);
		increment(s);
		increment(s);
		increment(s);
		expect(s.v).toBe(3);
	});

	it('works with negative numbers', () => {
		const s = source(-5);
		increment(s);
		expect(s.v).toBe(-4);
	});

	it('works with non-integer numbers', () => {
		const s = source(1.5);
		increment(s);
		expect(s.v).toBe(2.5);
	});

	it('increments to a distinct value so the source is changed', () => {
		const s = source(10);
		const before = s.v;
		increment(s);
		expect(s.v).not.toBe(before);
		expect(s.v).toBe(11);
	});

	it('updates the write version of the source', () => {
		const s = source(0);
		const wv = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(wv);
	});

	it('returns undefined', () => {
		const s = source(0);
		expect(increment(s)).toBeUndefined();
	});

	it('only affects the given source', () => {
		const a = source(1);
		const b = source(1);
		increment(a);
		expect(a.v).toBe(2);
		expect(b.v).toBe(1);
	});

	it('follows JS addition semantics for non-numeric values', () => {
		const s = source(undefined);
		increment(s);
		expect(s.v).toBeNaN();

		const t = source('1');
		increment(t);
		expect(t.v).toBe('11');
	});
});
