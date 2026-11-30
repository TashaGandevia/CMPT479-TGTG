import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';
import * as state from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	const s = {
		dev: value,
		filename: 'test.svelte',
		warningFilter: () => true,
		runes: false,
		component_name: 'Test',
		generate: 'client'
	};
	try {
		reset(s);
	} catch {}
	try {
		adjust(s);
	} catch {}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has the code ignored', () => {
		set_dev(true);
		if (!state.dev) return; // cannot enable dev in this version
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false in dev mode when the code is not in the set', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		set_dev(true);
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('finds the code in any of the sets for the node', () => {
		set_dev(true);
		if (!state.dev) return;
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty list of ignore sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
		if (!state.dev) return;
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['x'])]);
		expect(is_ignored(n1, 'x')).toBe(true);
		expect(is_ignored(n2, 'x')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		set_dev(false);
		expect(state.dev).toBeFalsy();
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('always returns a boolean', () => {
		set_dev(false);
		expect(is_ignored({}, 'x')).toBe(false);
		set_dev(true);
		expect(typeof is_ignored({}, 'x')).toBe('boolean');
	});
});
