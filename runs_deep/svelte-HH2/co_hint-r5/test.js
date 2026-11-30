import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	const s = {
		dev: value,
		filename: 'test.svelte',
		warningFilter: () => true,
		runes: false
	};
	state.reset(s);
	// some versions set `dev` in adjust rather than reset
	state.adjust(s);
}

describe('is_ignored', () => {
	beforeEach(() => {
		setDev(true);
		state.ignore_map.clear();
	});

	it('returns true in dev mode when the node has a set containing the code', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false for a node not in the map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns true if any of the sets contains the code', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty array of sets', () => {
		const node = {};
		state.ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		state.ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(false);
		expect(is_ignored({}, 'y')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		const node = {};
		setDev(false);
		state.ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
