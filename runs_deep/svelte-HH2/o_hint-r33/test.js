import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored } from '../packages/svelte/src/compiler/state.js';

function do_reset(dev) {
	state.reset({
		dev,
		filename: 'Test.svelte',
		warning_filter: () => true
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		do_reset(true);
		state.ignore_map.clear();
	});

	it('returns true when the node has a set containing the code (dev mode)', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false for an unknown node', () => {
		state.ignore_map.set({}, [new Set(['foo'])]);
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false for a node with an empty array', () => {
		const node = {};
		state.ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false when not in dev mode, even if code is present', () => {
		do_reset(false);
		const node = {};
		state.ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		state.ignore_map.set(a, [new Set(['x'])]);
		state.ignore_map.set(b, [new Set(['y'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(a, 'y')).toBe(false);
		expect(is_ignored(b, 'y')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});
});
