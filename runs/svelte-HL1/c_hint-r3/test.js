import { describe, it, expect } from 'vitest';
import { source, increment } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { get } from '../packages/svelte/src/internal/client/runtime.js';

describe('increment', () => {
	it('increases the value of a source by 1', () => {
		const s = source(0);
		increment(s);
		expect(s.v).toBe(1);
	});

	it('can be called repeatedly and accumulates', () => {
		const s = source(0);
		increment(s);
		increment(s);
		increment(s);
		expect(s.v).toBe(3);
	});

	it('works from a non-zero starting value', () => {
		const s = source(41);
		increment(s);
		expect(s.v).toBe(42);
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

	it('is reflected when reading via get', () => {
		const s = source(10);
		increment(s);
		expect(get(s)).toBe(11);
	});

	it('returns undefined', () => {
		const s = source(0);
		expect(increment(s)).toBeUndefined();
	});

	it('only affects the given source', () => {
		const a = source(1);
		const b = source(1);
		increment(a);
		expect(a.v).toBe(2);
		expect(b.v).toBe(1);
	});

	it('follows JS addition semantics for non-number values', () => {
		const s = source('1');
		increment(s);
		expect(s.v).toBe('11');
	});
});
