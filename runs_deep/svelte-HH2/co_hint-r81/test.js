import { describe, it, expect, beforeEach } from 'vitest';
import {
	is_ignored,
	ignore_map,
	reset,
	adjust
} from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({ filename: 'test.svelte', dev, warningFilter: () => true });
	adjust({ dev, runes: false });
	ignore_map.clear();
}

describe('is_ignored', () => {
	describe('in dev mode', () => {
		beforeEach(() => {
			setup(true);
		});

		it('returns true when a code is in one of the sets', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		});

		it('returns true when the code is in any of several sets', () => {
			const node = {};
			ignore_map.set(node, [new Set(['x']), new Set(['y', 'z'])]);
			expect(is_ignored(node, 'z')).toBe(true);
			expect(is_ignored(node, 'x')).toBe(true);
		});

		it('returns false when the code is not in any set', () => {
			const node = {};
			ignore_map.set(node, [new Set(['x']), new Set(['y'])]);
			expect(is_ignored(node, 'other')).toBe(false);
		});

		it('returns false for a node not in the map', () => {
			expect(is_ignored({}, 'x')).toBe(false);
		});

		it('returns false for an empty array of sets', () => {
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'x')).toBe(false);
		});

		it('distinguishes between nodes', () => {
			const a = {};
			const b = {};
			ignore_map.set(a, [new Set(['x'])]);
			ignore_map.set(b, [new Set(['y'])]);
			expect(is_ignored(a, 'x')).toBe(true);
			expect(is_ignored(a, 'y')).toBe(false);
			expect(is_ignored(b, 'y')).toBe(true);
		});

		it('always returns a boolean', () => {
			expect(is_ignored({}, 'x')).toBe(false);
			const node = {};
			ignore_map.set(node, [new Set(['x'])]);
			expect(is_ignored(node, 'x')).toBe(true);
		});
	});

	describe('when not in dev mode', () => {
		beforeEach(() => {
			setup(false);
		});

		it('returns false even if the code is registered', () => {
			const node = {};
			ignore_map.set(node, [new Set(['x'])]);
			expect(is_ignored(node, 'x')).toBe(false);
		});
	});
});
