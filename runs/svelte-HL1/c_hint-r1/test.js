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

	it('increments by exactly one on each call', () => {
		const s = source(10);
		increment(s);
		expect(s.v).toBe(11);
		increment(s);
		expect(s.v).toBe(12);
		increment(s);
		expect(s.v).toBe(13);
	});

	it('handles negative numbers', () => {
		const s = source(-5);
		increment(s);
		expect(s.v).toBe(-4);
		increment(s);
		expect(s.v).toBe(-3);
	});

	it('crosses zero correctly', () => {
		const s = source(-1);
		increment(s);
		expect(s.v).toBe(0);
	});

	it('handles floating point values', () => {
		const s = source(1.5);
		increment(s);
		expect(s.v).toBe(2.5);
	});

	it('returns undefined', () => {
		const s = source(0);
		expect(increment(s)).toBeUndefined();
	});

	it('works with mutable sources', () => {
		const s = mutable_source(41);
		increment(s);
		expect(s.v).toBe(42);
	});

	it('bumps the write version of the source', () => {
		const s = source(0);
		const before = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(before);
	});

	it('does not affect other sources', () => {
		const a = source(1);
		const b = source(100);
		increment(a);
		expect(a.v).toBe(2);
		expect(b.v).toBe(100);
	});

	it('uses JS addition semantics for non-number values', () => {
		const s = source('a');
		increment(s);
		expect(s.v).toBe('a1');
	});

	it('keeps NaN as NaN', () => {
		const s = source(NaN);
		increment(s);
		expect(s.v).toBeNaN();
	});

	it('handles large counts via repeated calls', () => {
		const s = source(0);
		for (let i = 0; i < 1000; i++) increment(s);
		expect(s.v).toBe(1000);
	});
});
