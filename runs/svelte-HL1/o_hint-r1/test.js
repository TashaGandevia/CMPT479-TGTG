import { describe, it, expect } from 'vitest';
import { increment, source } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { get } from '../packages/svelte/src/internal/client/runtime.js';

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

	it('increments cumulatively on repeated calls', () => {
		const s = source(0);
		increment(s);
		increment(s);
		increment(s);
		expect(s.v).toBe(3);
	});

	it('works with non-zero starting values', () => {
		const s = source(41);
		increment(s);
		expect(s.v).toBe(42);
	});

	it('works with negative values', () => {
		const s = source(-1);
		increment(s);
		expect(s.v).toBe(0);
		increment(s);
		expect(s.v).toBe(1);
	});

	it('works with fractional values', () => {
		const s = source(0.5);
		increment(s);
		expect(s.v).toBe(1.5);
	});

	it('is observable through get()', () => {
		const s = source(10);
		increment(s);
		expect(get(s)).toBe(11);
	});

	it('only affects the given source', () => {
		const a = source(0);
		const b = source(0);
		increment(a);
		expect(a.v).toBe(1);
		expect(b.v).toBe(0);
	});

	it('bumps the write version of the source', () => {
		const s = source(0);
		const before = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(before);
	});
});
