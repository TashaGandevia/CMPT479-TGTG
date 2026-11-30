import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	adjust({ dev: value, runes: false, component_name: 'Test', filename: 'Test.svelte' });
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	afterEach(() => {
		ignore_map.clear();
		set_dev(false);
	});

	describe('when dev is true', () => {
		beforeEach(() => {
			set_dev(true);
		});

		it('returns true when the node has a set containing the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		});

		it('returns false when the node is not in the map', () => {
			expect(is_ignored({}, 'some_code')).toBe(false);
		});

		it('returns false when the code is not in any set', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
			expect(is_ignored(node, 'c')).toBe(false);
		});

		it('returns true when any of several sets contains the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'c')).toBe(true);
			expect(is_ignored(node, 'd')).toBe(false);
		});

		it('returns false for an empty array of sets', () => {
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('returns false for empty sets', () => {
			const node = {};
			ignore_map.set(node, [new Set()]);
			expect(is_ignored(node, 'a')).toBe(false);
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
	});

	describe('when dev is false', () => {
		beforeEach(() => {
			set_dev(false);
		});

		it('returns false even if the node has the code ignored', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a'])]);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored({}, 'a')).toBe(false);
		});
	});
});
