import { describe, it, expect } from 'vitest';
import { source, increment, state } from '../packages/svelte/src/internal/client/reactivity/sources.js';

describe('increment', () => {
	it('increases the value of a source by 1', () => {
		const s = source(0);
		increment(s);
		expect(s.v).toBe(1);
	});

	it('returns undefined', () => {
		const s = source(5);
		expect(increment(s)).toBeUndefined();
	});

	it('can be called repeatedly and accumulates', () => {
		const s = source(10);
		increment(s);
		increment(s);
		increment(s);
		expect(s.v).toBe(13);
	});

	it('works with negative numbers', () => {
		const s = source(-1);
		increment(s);
		expect(s.v).toBe(0);
		increment(s);
		expect(s.v).toBe(1);
	});

	it('works with fractional numbers', () => {
		const s = source(0.5);
		increment(s);
		expect(s.v).toBe(1.5);
	});

	it('works with sources created through state()', () => {
		const s = state(41);
		increment(s);
		expect(s.v).toBe(42);
	});

	it('bumps the write version when the value changes', () => {
		const s = source(0);
		const before = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(before);
	});

	it('only affects the given source', () => {
		const a = source(1);
		const b = source(1);
		increment(a);
		expect(a.v).toBe(2);
		expect(b.v).toBe(1);
	});

	it('uses JS addition semantics for non-number values', () => {
		const s = source('a');
		increment(s);
		expect(s.v).toBe('a1');
	});

	it('handles large values', () => {
		const s = source(Number.MAX_SAFE_INTEGER - 1);
		increment(s);
		expect(s.v).toBe(Number.MAX_SAFE_INTEGER);
	});
});
