import { describe, it, expect } from 'vitest';
import { source, state, increment } from '../packages/svelte/src/internal/client/reactivity/sources.js';

describe('increment', () => {
	it('increments a source from 0 to 1', () => {
		const s = source(0);
		increment(s);
		expect(s.v).toBe(1);
	});

	it('returns undefined', () => {
		const s = source(0);
		expect(increment(s)).toBeUndefined();
	});

	it('increments repeatedly', () => {
		const s = source(0);
		increment(s);
		increment(s);
		increment(s);
		expect(s.v).toBe(3);
	});

	it('works with negative values', () => {
		const s = source(-5);
		increment(s);
		expect(s.v).toBe(-4);
	});

	it('works with floating point values', () => {
		const s = source(1.5);
		increment(s);
		expect(s.v).toBe(2.5);
	});

	it('works with sources created via state()', () => {
		const s = state(10);
		increment(s);
		expect(s.v).toBe(11);
	});

	it('bumps the write version of the source', () => {
		const s = source(0);
		const before = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(before);
	});

	it('only affects the given source', () => {
		const a = source(1);
		const b = source(100);
		increment(a);
		expect(a.v).toBe(2);
		expect(b.v).toBe(100);
	});

	it('follows JS addition semantics for non-number values', () => {
		const s = source('1');
		increment(s);
		expect(s.v).toBe('11');
	});
});
