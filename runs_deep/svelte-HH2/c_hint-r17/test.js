import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	state.reset({
		dev,
		filename: 'test.svelte',
		warningFilter: () => true
	});
	state.ignore_map.clear();
}

describe('is_ignored', () => {
	let node;

	beforeEach(() => {
		node = { type: 'Fragment' };
	});

	describe('in dev mode', () => {
		beforeEach(() => setup(true));

		it('returns false for a node that is not in the ignore map', () => {
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns true when the code is in the node\'s ignore set', () => {
			state.ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		});

		it('returns false when the code is not in the node\'s ignore set', () => {
			state.ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'other_code')).toBe(false);
		});

		it('returns true if any of the sets contains the code', () => {
			state.ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'c')).toBe(true);
			expect(is_ignored(node, 'd')).toBe(false);
		});

		it('returns false for an empty array of sets', () => {
			state.ignore_map.set(node, []);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('returns false for empty sets', () => {
			state.ignore_map.set(node, [new Set()]);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('is specific to the node', () => {
			const other = { type: 'Other' };
			state.ignore_map.set(node, [new Set(['a'])]);
			expect(is_ignored(other, 'a')).toBe(false);
			expect(is_ignored(node, 'a')).toBe(true);
		});

		it('always returns a boolean', () => {
			expect(is_ignored(node, 'a')).toBe(false);
			state.ignore_map.set(node, [new Set(['a'])]);
			expect(typeof is_ignored(node, 'a')).toBe('boolean');
		});
	});

	describe('when not in dev mode', () => {
		beforeEach(() => setup(false));

		it('returns false even if the code is in the ignore map', () => {
			state.ignore_map.set(node, [new Set(['a'])]);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored(node, 'a')).toBe(false);
		});
	});
});
