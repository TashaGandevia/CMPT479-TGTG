import { describe, it, expect, vi } from 'vitest';
import { source, increment } from '../packages/svelte/src/internal/client/reactivity/sources.js';

describe('increment', () => {
	it('increments the value of a source by 1', () => {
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

	it('returns undefined', () => {
		const s = source(0);
		expect(increment(s)).toBeUndefined();
	});

	it('only changes the given source', () => {
		const a = source(1);
		const b = source(10);
		increment(a);
		expect(a.v).toBe(2);
		expect(b.v).toBe(10);
	});

	it('bumps the write version of the source', () => {
		const s = source(0);
		const before = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(before);
	});
});
