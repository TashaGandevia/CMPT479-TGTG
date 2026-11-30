import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	adjust({
		dev: value,
		runes: false,
		component_name: 'Test',
		filename: 'test.svelte'
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	it('returns true when node has a matching ignored code in dev mode', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false for a node not in the map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('does not confuse different node objects', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		set_dev(false);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});
});
