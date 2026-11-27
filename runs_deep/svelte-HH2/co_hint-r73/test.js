import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({ dev, filename: 'test.svelte', warning_filter: () => true });
	ignore_map.clear();
}

describe('is_ignored', () => {
	let node;

	beforeEach(() => {
		node = { type: 'Fake' };
	});

	it('returns true when dev is enabled and the node ignores the code', () => {
		setup(true);
		expect(state.dev).toBe(true);
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when dev is disabled even if the code is ignored', () => {
		setup(false);
		expect(state.dev).toBeFalsy();
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBeFalsy();
	});

	it('returns false for a node not in the ignore map', () => {
		setup(true);
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored({ type: 'Other' }, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		setup(true);
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('returns true when any one of several sets contains the code', () => {
		setup(true);
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty array of sets', () => {
		setup(true);
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns false for empty sets', () => {
		setup(true);
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		setup(true);
		const other = { type: 'Other' };
		ignore_map.set(node, [new Set(['x'])]);
		ignore_map.set(other, [new Set(['y'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(false);
		expect(is_ignored(other, 'y')).toBe(true);
		expect(is_ignored(other, 'x')).toBe(false);
	});
});
