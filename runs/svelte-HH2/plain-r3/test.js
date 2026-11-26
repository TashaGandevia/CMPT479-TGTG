import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored } from '../packages/svelte/src/compiler/state.js';

function configure(dev) {
	const opts = {
		dev,
		filename: 'Component.svelte',
		rootDir: undefined,
		runes: false,
		warningFilter: () => true,
		name: 'Component'
	};
	state.reset(opts);
	state.adjust(opts);
	// make sure the map is clean regardless of what reset/adjust do
	state.ignore_map.clear();
}

describe('is_ignored', () => {
	describe('in dev mode', () => {
		beforeEach(() => {
			configure(true);
		});

		it('returns true when the node has a matching ignored code', () => {
			const node = { type: 'Fragment' };
			state.ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		});

		it('returns false when the code is not in any set', () => {
			const node = {};
			state.ignore_map.set(node, [new Set(['some_code'])]);
			expect(is_ignored(node, 'other_code')).toBe(false);
		});

		it('returns false for a node not in the map', () => {
			expect(is_ignored({}, 'some_code')).toBe(false);
		});

		it('returns false when the node has an empty list of ignores', () => {
			const node = {};
			state.ignore_map.set(node, []);
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns true when any of several sets contains the code', () => {
			const node = {};
			state.ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'c')).toBe(true);
			expect(is_ignored(node, 'd')).toBe(false);
		});

		it('distinguishes between different nodes', () => {
			const a = {};
			const b = {};
			state.ignore_map.set(a, [new Set(['x'])]);
			state.ignore_map.set(b, [new Set(['y'])]);
			expect(is_ignored(a, 'x')).toBe(true);
			expect(is_ignored(a, 'y')).toBe(false);
			expect(is_ignored(b, 'y')).toBe(true);
			expect(is_ignored(b, 'x')).toBe(false);
		});

		it('always returns a boolean', () => {
			const node = {};
			expect(is_ignored(node, 'x')).toBe(false);
			state.ignore_map.set(node, [new Set(['x'])]);
			expect(is_ignored(node, 'x')).toBe(true);
		});
	});

	describe('when not in dev mode', () => {
		beforeEach(() => {
			configure(false);
		});

		it('returns false even if the node has a matching ignored code', () => {
			const node = {};
			state.ignore_map.set(node, [new Set(['some_code'])]);
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored({}, 'some_code')).toBe(false);
		});
	});
});
