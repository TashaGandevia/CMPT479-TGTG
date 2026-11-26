import { describe, it, expect } from 'vitest';
import {
	increment,
	source,
	mutable_source
} from '../packages/svelte/src/internal/client/reactivity/sources.js';

describe('increment', () => {
	it('increments a source value by one', () => {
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

	it('works with floating point numbers', () => {
		const s = source(0.5);
		increment(s);
		expect(s.v).toBe(1.5);
	});

	it('works with mutable sources', () => {
		const s = mutable_source(10);
		increment(s);
		expect(s.v).toBe(11);
	});

	it('bumps the write version when the value changes', () => {
		const s = source(0);
		const before = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(before);
	});

	it('increments independent sources independently', () => {
		const a = source(1);
		const b = source(100);
		increment(a);
		expect(a.v).toBe(2);
		expect(b.v).toBe(100);
		increment(b);
		expect(b.v).toBe(101);
		expect(a.v).toBe(2);
	});

	it('returns undefined', () => {
		const s = source(0);
		expect(increment(s)).toBeUndefined();
	});

	it('uses JS addition semantics on non-number values', () => {
		const s = source('a');
		increment(s);
		expect(s.v).toBe('a1');
	});
});
