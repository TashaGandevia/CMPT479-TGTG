import { describe, it, expect } from 'vitest';
import {
	increment,
	source,
	mutable_source
} from '../packages/svelte/src/internal/client/reactivity/sources.js';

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

	it('handles negative values', () => {
		const s = source(-5);
		increment(s);
		expect(s.v).toBe(-4);
		increment(s);
		increment(s);
		expect(s.v).toBe(-2);
	});

	it('handles fractional values', () => {
		const s = source(0.5);
		increment(s);
		expect(s.v).toBe(1.5);
	});

	it('works with large numbers', () => {
		const s = source(1000000);
		increment(s);
		expect(s.v).toBe(1000001);
	});

	it('returns undefined', () => {
		const s = source(1);
		expect(increment(s)).toBeUndefined();
	});

	it('works on mutable sources', () => {
		const s = mutable_source(10);
		increment(s);
		expect(s.v).toBe(11);
	});

	it('works on immutable mutable sources', () => {
		const s = mutable_source(10, true);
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
		const b = source(1);
		increment(a);
		expect(a.v).toBe(2);
		expect(b.v).toBe(1);
	});

	it('follows JS addition semantics for non-numbers', () => {
		const s = source('1');
		increment(s);
		expect(s.v).toBe('11');
	});
});
