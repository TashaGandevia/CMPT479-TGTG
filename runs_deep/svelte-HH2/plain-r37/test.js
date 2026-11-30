import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, reset, ignore_map } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		dev,
		filename: 'Test.svelte',
		rootDir: undefined,
		warning_filter: () => true
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('returns true when the node has a set containing the code (dev mode)', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
	});

	it('returns false for a node that is not in the map', () => {
		const node = { type: 'Fragment' };
		const other = { type: 'Other' };
		ignore_map.set(other, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns false for empty sets', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between nodes', () => {
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['a'])]);
		ignore_map.set(n2, [new Set(['b'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n1, 'b')).toBe(false);
		expect(is_ignored(n2, 'b')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		setup(false);
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns strictly boolean values', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
		expect(is_ignored({}, 'a')).toBe(false);
	});
});
