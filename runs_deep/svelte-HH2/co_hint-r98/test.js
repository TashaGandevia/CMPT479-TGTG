import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	reset({
		filename: 'Test.svelte',
		warning_filter: () => true,
		warningFilter: () => true,
		dev: value
	});
	adjust({
		dev: value,
		runes: false,
		component_name: 'Test'
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
	});

	it('returns true when the node has a set containing the code (dev mode)', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node is not in the ignore map', () => {
		const node = { type: 'Fragment' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('returns true when any of the sets has the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
	});

	it('returns false for an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('does not leak between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('uses node identity, not structural equality', () => {
		const a = { type: 'X' };
		const b = { type: 'X' };
		ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when not in dev mode, even if the code is present', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('returns a falsy value when dev is false', () => {
		set_dev(false);
		expect(is_ignored({}, 'x')).toBeFalsy();
	});
});
