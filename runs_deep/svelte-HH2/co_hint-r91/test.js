import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	reset({
		dev: value,
		filename: 'test.svelte',
		source: '',
		warning_filter: () => true
	});
	adjust({
		dev: value,
		runes: true,
		component_name: 'Test',
		filename: 'test.svelte'
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a set containing the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false in dev mode when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false for a node not in the map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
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

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		set_dev(false);
		// set_dev may reset the map in some versions; re-add to be sure
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'foo')).toBe(false);
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
	});
});
