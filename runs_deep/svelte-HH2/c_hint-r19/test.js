import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	reset({
		filename: 'a.svelte',
		dev: value,
		warning: () => true,
		runes: false
	});
	adjust({
		dev: value,
		runes: false,
		component_name: 'Test',
		filename: 'a.svelte'
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('returns true when dev is on and the code is in an ignore set for the node', () => {
		const node = { type: 'Node' };
		ignore_map.set(node, [new Set(['code_a', 'code_b'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_b')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = { type: 'Node' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'other')).toBe(false);
	});

	it('returns false for a node that has no entry in the ignore map', () => {
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('checks all sets in the array for the node', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false when the node has an empty array of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('does not leak ignores between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('returns false when dev is off, even if the code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns a boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		expect(typeof is_ignored(node, 'a')).toBe('boolean');
		expect(typeof is_ignored({}, 'a')).toBe('boolean');
	});
});
