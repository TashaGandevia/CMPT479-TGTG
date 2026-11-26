import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	reset({
		dev: value,
		filename: '/test/Component.svelte',
		rootDir: '/test',
		warning_filter: () => true
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('returns true when dev is on and the node has the code in an ignore set', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'b')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		ignore_map.set({}, [new Set(['a'])]);
		expect(is_ignored({}, 'a')).toBe(false);
	});

	it('returns false when the node has an empty ignore list', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('checks all sets in the list', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('does not leak between nodes', () => {
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['a'])]);
		ignore_map.set(n2, [new Set(['b'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n1, 'b')).toBe(false);
		expect(is_ignored(n2, 'b')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('returns false when dev is off even if the code is in the map', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		set_dev(false);
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'a')).toBe(false);
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		set_dev(false);
		expect(typeof is_ignored(node, 'a')).toBe('boolean');
	});
});
