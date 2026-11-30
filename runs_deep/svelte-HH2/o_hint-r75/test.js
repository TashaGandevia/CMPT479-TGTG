import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({ dev, filename: 'test.svelte', warning_filter: () => true });
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('returns true when the node has a matching code in dev mode', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false for a node not in the map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false for an empty list of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns true if any one of multiple sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['x'])]);
		expect(is_ignored(n1, 'x')).toBe(true);
		expect(is_ignored(n2, 'x')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when not in dev mode, even with a matching code', () => {
		setup(false);
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
