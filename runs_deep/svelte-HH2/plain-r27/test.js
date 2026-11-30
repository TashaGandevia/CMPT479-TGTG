import { describe, it, expect, beforeEach } from 'vitest';
import {
	is_ignored,
	ignore_map,
	reset,
	adjust,
	push_ignore,
	pop_ignore,
	get_ignore_snapshot
} from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		dev,
		filename: 'Component.svelte',
		rootDir: undefined,
		warning_filter: () => true,
		warningFilter: () => true
	});
	try {
		adjust({ dev, runes: false });
	} catch {
		// adjust may not be needed in some versions
	}
	ignore_map.clear();
}

describe('is_ignored', () => {
	describe('in dev mode', () => {
		beforeEach(() => {
			setup(true);
		});

		it('returns true when the node has a matching ignored code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		});

		it('returns false when the code is not in the ignore set', () => {
			const node = {};
			ignore_map.set(node, [new Set(['some_code'])]);
			expect(is_ignored(node, 'other_code')).toBe(false);
		});

		it('returns false for a node not present in the map', () => {
			expect(is_ignored({}, 'some_code')).toBe(false);
		});

		it('returns false when the node has an empty ignore list', () => {
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns true if any of the sets contains the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'c')).toBe(true);
			expect(is_ignored(node, 'd')).toBe(false);
		});

		it('distinguishes between different nodes', () => {
			const n1 = {};
			const n2 = {};
			ignore_map.set(n1, [new Set(['x'])]);
			ignore_map.set(n2, [new Set(['y'])]);
			expect(is_ignored(n1, 'x')).toBe(true);
			expect(is_ignored(n1, 'y')).toBe(false);
			expect(is_ignored(n2, 'y')).toBe(true);
			expect(is_ignored(n2, 'x')).toBe(false);
		});

		it('always returns a boolean', () => {
			const node = {};
			expect(is_ignored(node, 'x')).toBe(false);
			ignore_map.set(node, [new Set(['x'])]);
			expect(is_ignored(node, 'x')).toBe(true);
		});

		it('works with snapshots taken from the ignore stack', () => {
			const node = {};
			push_ignore(['snap_code']);
			ignore_map.set(node, get_ignore_snapshot());
			pop_ignore();
			expect(is_ignored(node, 'snap_code')).toBe(true);
			expect(is_ignored(node, 'nope')).toBe(false);
		});
	});

	describe('when not in dev mode', () => {
		beforeEach(() => {
			setup(false);
		});

		it('returns false even if the code is ignored for the node', () => {
			const node = {};
			ignore_map.set(node, [new Set(['some_code'])]);
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored({}, 'some_code')).toBe(false);
		});
	});
});
