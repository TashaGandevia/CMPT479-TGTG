import { describe, it, expect } from 'vitest';
import { source, increment } from '../packages/svelte/src/internal/client/reactivity/sources.js';

describe('increment', () => {
	it('increments a source from 0 to 1', () => {
		const s = source(0);
		increment(s);
		expect(s.v).toBe(1);
	});

	it('increments by exactly one each time it is called', () => {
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
		increment(s);
		increment(s);
		increment(s);
		expect(s.v).toBe(-1);
	});

	it('works with non-integer values', () => {
		const s = source(1.5);
		increment(s);
		expect(s.v).toBe(2.5);
	});

	it('works with large values', () => {
		const s = source(1000000);
		increment(s);
		expect(s.v).toBe(1000001);
	});

	it('returns undefined', () => {
		const s = source(0);
		expect(increment(s)).toBeUndefined();
	});

	it('only affects the given source', () => {
		const a = source(10);
		const b = source(20);
		increment(a);
		expect(a.v).toBe(11);
		expect(b.v).toBe(20);
	});

	it('bumps the write version of the source', () => {
		const s = source(0);
		const before = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(before);
	});
});
