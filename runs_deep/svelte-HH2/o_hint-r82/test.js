import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	adjust({
		dev: value,
		runes: false,
		warning: () => true,
		component_name: 'Test',
		filename: 'Test.svelte'
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	it('returns true when the node has an ignore set containing the code (dev mode)', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'other_code')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({ type: 'Unknown' }, 'some_code')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('checks all ignore sets in the list', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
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

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		set_dev(false);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns a boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(typeof is_ignored(node, 'some_code')).toBe('boolean');
		expect(typeof is_ignored({}, 'some_code')).toBe('boolean');
	});
});
