import { describe, it, expect } from 'vitest';
import { source, increment } from '../packages/svelte/src/internal/client/reactivity/sources.js';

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

	it('increments from a non-zero starting value', () => {
		const s = source(41);
		increment(s);
		expect(s.v).toBe(42);
	});

	it('increments negative values', () => {
		const s = source(-1);
		increment(s);
		expect(s.v).toBe(0);
	});

	it('increments floating point values by exactly one', () => {
		const s = source(1.5);
		increment(s);
		expect(s.v).toBe(2.5);
	});

	it('does not affect other sources', () => {
		const a = source(10);
		const b = source(20);
		increment(a);
		expect(a.v).toBe(11);
		expect(b.v).toBe(20);
	});

	it('updates the write version of the source', () => {
		const s = source(0);
		const before = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(before);
	});

	it('returns undefined', () => {
		const s = source(0);
		expect(increment(s)).toBeUndefined();
	});
});
