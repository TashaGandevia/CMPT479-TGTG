import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	try {
		state.adjust({ dev: value, runes: false, component_name: 'Test' });
	} catch {
		// ignore
	}
	if (state.dev !== value) {
		try {
			state.reset({
				dev: value,
				filename: 'test.svelte',
				source: '',
				warning: () => true
			});
		} catch {
			// ignore
		}
	}
	if (state.dev !== value) {
		throw new Error('could not set dev state to ' + value);
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	describe('when dev is true', () => {
		beforeEach(() => {
			setDev(true);
		});

		it('returns true when the code is in the single ignore set of the node', () => {
			const node = { type: 'Fragment' };
			ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		});

		it('returns false when the code is not in the ignore set', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'other_code')).toBe(false);
		});

		it('returns false for a node that is not in the map', () => {
			const node = {};
			expect(is_ignored(node, 'any')).toBe(false);
		});

		it('returns false for a node with an empty array of sets', () => {
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'any')).toBe(false);
		});

		it('returns false for a node with an empty set', () => {
			const node = {};
			ignore_map.set(node, [new Set()]);
			expect(is_ignored(node, 'any')).toBe(false);
		});

		it('returns true if any of several sets contains the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'd'])]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'b')).toBe(true);
			expect(is_ignored(node, 'd')).toBe(true);
			expect(is_ignored(node, 'z')).toBe(false);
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

		it('always returns a strict boolean', () => {
			const node = {};
			ignore_map.set(node, [new Set(['x'])]);
			expect(is_ignored(node, 'x')).toBe(true);
			expect(is_ignored(node, 'y')).toBe(false);
			expect(is_ignored({}, 'x')).toBe(false);
		});
	});

	describe('when dev is false', () => {
		beforeEach(() => {
			setDev(false);
		});

		it('returns false even if the code is in the ignore set', () => {
			const node = {};
			ignore_map.set(node, [new Set(['x'])]);
			expect(is_ignored(node, 'x')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored({}, 'x')).toBe(false);
		});
	});
});
