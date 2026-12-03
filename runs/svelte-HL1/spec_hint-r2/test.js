import { describe, it, expect } from 'vitest';
import { increment, source, mutable_source } from '../packages/svelte/src/internal/client/reactivity/sources.js';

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

	it('returns undefined', () => {
		const s = source(10);
		expect(increment(s)).toBeUndefined();
	});

	it('bumps the write version of the source', () => {
		const s = source(0);
		const before = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(before);
	});

	it('works with mutable sources', () => {
		const s = mutable_source(41);
		increment(s);
		expect(s.v).toBe(42);
	});

	it('does not affect other sources', () => {
		const a = source(1);
		const b = source(1);
		increment(a);
		expect(a.v).toBe(2);
		expect(b.v).toBe(1);
	});

	it('follows JS addition semantics for non-number values', () => {
		const s = source('1');
		increment(s);
		expect(s.v).toBe('11');
	});

	it('handles large values', () => {
		const s = source(Number.MAX_SAFE_INTEGER - 1);
		increment(s);
		expect(s.v).toBe(Number.MAX_SAFE_INTEGER);
	});
});
