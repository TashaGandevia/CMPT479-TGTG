import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map, adjust, reset } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	adjust({
		dev: value,
		runes: false,
		generate: 'client',
		filename: 'test.svelte',
		warningFilter: () => true
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	it('returns true when node has a set containing the code in dev mode', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(state.dev).toBe(true);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('returns false for a node that is not in the map', () => {
		const node = {};
		ignore_map.set({}, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'z'])]);
		expect(is_ignored(node, 'z')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns false when not in dev mode, even if code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		set_dev(false);
		expect(state.dev).toBe(false);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['a'])]);
		ignore_map.set(n2, [new Set(['b'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n1, 'b')).toBe(false);
		expect(is_ignored(n2, 'b')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});
});
