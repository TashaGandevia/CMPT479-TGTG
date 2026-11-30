import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		source: '',
		filename: 'test.svelte',
		warning_filter: () => true,
		dev,
		runes: true,
		rootDir: undefined
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	describe('in dev mode', () => {
		beforeEach(() => {
			setup(true);
		});

		it('returns true when the node has a set containing the code', () => {
			const node = { type: 'Fake' };
			ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		});

		it('returns false when the node has sets but none contain the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
			expect(is_ignored(node, 'baz')).toBe(false);
		});

		it('returns false for a node not in the map', () => {
			expect(is_ignored({}, 'foo')).toBe(false);
		});

		it('returns false when the node has an empty array of sets', () => {
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'foo')).toBe(false);
		});

		it('returns true if any one of multiple sets contains the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c'])]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'b')).toBe(true);
			expect(is_ignored(node, 'c')).toBe(true);
			expect(is_ignored(node, 'd')).toBe(false);
		});

		it('is keyed by node identity', () => {
			const a = { type: 'X' };
			const b = { type: 'X' };
			ignore_map.set(a, [new Set(['code'])]);
			expect(is_ignored(a, 'code')).toBe(true);
			expect(is_ignored(b, 'code')).toBe(false);
		});

		it('returns a strict boolean', () => {
			const node = {};
			ignore_map.set(node, [new Set(['x'])]);
			expect(is_ignored(node, 'x')).toBe(true);
			expect(is_ignored(node, 'y')).toBe(false);
			expect(is_ignored({}, 'x')).toBe(false);
		});
	});

	describe('not in dev mode', () => {
		beforeEach(() => {
			setup(false);
		});

		it('returns false even if the node ignores the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['code'])]);
			expect(is_ignored(node, 'code')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored({}, 'code')).toBe(false);
		});
	});
});
