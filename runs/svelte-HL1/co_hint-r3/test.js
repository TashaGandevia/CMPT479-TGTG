import { describe, it, expect } from 'vitest';
import { increment, source, state, mutable_source } from '../packages/svelte/src/internal/client/reactivity/sources.js';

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

	it('increments negative numbers', () => {
		const s = source(-1);
		increment(s);
		expect(s.v).toBe(0);
		increment(s);
		expect(s.v).toBe(1);
	});

	it('increments floating point values', () => {
		const s = source(0.5);
		increment(s);
		expect(s.v).toBe(1.5);
	});

	it('returns undefined', () => {
		const s = source(0);
		expect(increment(s)).toBeUndefined();
	});

	it('only affects the given source', () => {
		const a = source(0);
		const b = source(10);
		increment(a);
		expect(a.v).toBe(1);
		expect(b.v).toBe(10);
	});

	it('bumps the write version of the source', () => {
		const s = source(0);
		const before = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(before);
	});

	it('bumps the write version on each call', () => {
		const s = source(0);
		increment(s);
		const first = s.wv;
		increment(s);
		expect(s.wv).toBeGreaterThan(first);
	});

	it('works with sources created by state()', () => {
		const s = state(5);
		increment(s);
		expect(s.v).toBe(6);
	});

	it('works with mutable sources', () => {
		const s = mutable_source(7);
		increment(s);
		expect(s.v).toBe(8);
	});

	it('works with immutable mutable sources', () => {
		const s = mutable_source(7, true);
		increment(s);
		expect(s.v).toBe(8);
	});
});
