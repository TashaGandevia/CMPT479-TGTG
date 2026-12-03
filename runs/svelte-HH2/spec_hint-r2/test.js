import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function set_dev(dev) {
	reset({
		dev,
		filename: 'test.svelte',
		rootDir: undefined,
		warning: () => true
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
	});

	it('returns true when a set for the node contains the code (dev mode)', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'baz')).toBe(false);
	});

	it('returns true when any one of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar', 'baz'])]);
		expect(is_ignored(node, 'baz')).toBe(true);
		expect(is_ignored(node, 'foo')).toBe(true);
	});

	it('returns false for a node not in the map', () => {
		const node = {};
		ignore_map.set({}, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false when the node has an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false when sets are empty', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns a boolean (not undefined) for unknown nodes', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		ignore_map.set(b, [new Set(['y'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(a, 'y')).toBe(false);
		expect(is_ignored(b, 'y')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is present', () => {
		const node = {};
		set_dev(false);
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});
});
