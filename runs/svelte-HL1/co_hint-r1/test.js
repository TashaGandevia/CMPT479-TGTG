import { describe, it, expect } from 'vitest';
import { source, increment } from '../packages/svelte/src/internal/client/reactivity/sources.js';

describe('increment', () => {
	it('increases the value of a source by 1', () => {
		const s = source(0);
		increment(s);
		expect(s.v).toBe(1);
	});

	it('accumulates over multiple calls', () => {
		const s = source(10);
		increment(s);
		increment(s);
		increment(s);
		expect(s.v).toBe(13);
	});

	it('works with negative numbers', () => {
		const s = source(-5);
		increment(s);
		expect(s.v).toBe(-4);
		increment(s);
		increment(s);
		expect(s.v).toBe(-2);
	});

	it('works with fractional numbers', () => {
		const s = source(0.5);
		increment(s);
		expect(s.v).toBe(1.5);
	});

	it('crosses zero correctly', () => {
		const s = source(-1);
		increment(s);
		expect(s.v).toBe(0);
	});

	it('returns undefined', () => {
		const s = source(1);
		expect(increment(s)).toBeUndefined();
	});

	it('bumps the write version of the source', () => {
		const s = source(0);
		const before = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(before);
	});

	it('bumps the write version on every call', () => {
		const s = source(0);
		increment(s);
		const first = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(first);
	});

	it('only affects the given source', () => {
		const a = source(1);
		const b = source(1);
		increment(a);
		expect(a.v).toBe(2);
		expect(b.v).toBe(1);
	});

	it('handles large values', () => {
		const s = source(Number.MAX_SAFE_INTEGER - 1);
		increment(s);
		expect(s.v).toBe(Number.MAX_SAFE_INTEGER);
	});
});
