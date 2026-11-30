import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	const s = {
		dev: value,
		filename: 'test.svelte',
		warningFilter: () => true,
		runes: false,
		component_name: 'Test'
	};
	try {
		state.reset(s);
	} catch {
		// ignore
	}
	try {
		state.adjust(s);
	} catch {
		// ignore
	}
}

describe('is_ignored', () => {
	let node;

	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
		node = { type: 'Fragment' };
	});

	it('returns true when dev is on and the node has a matching ignored code', () => {
		expect(state.dev).toBe(true);
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false for a node that is not in the map', () => {
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored({ type: 'Other' }, 'foo')).toBe(false);
	});

	it('returns true if any of the sets contains the code', () => {
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns false for an empty set', () => {
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns a strict boolean', () => {
		expect(is_ignored(node, 'a')).toBe(false);
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
	});

	it('returns false when dev is off, even if the code is ignored', () => {
		set_dev(false);
		expect(state.dev).toBe(false);
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(false);
	});
});
