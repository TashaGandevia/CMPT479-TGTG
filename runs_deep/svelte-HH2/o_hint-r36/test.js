import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		dev,
		filename: 'Component.svelte',
		warning_filter: () => true,
		warningFilter: () => true
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	let node;

	beforeEach(() => {
		node = { type: 'Fragment' };
	});

	it('returns false when dev is false even if the code is ignored', () => {
		setup(false);
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns true in dev mode when the node has the code ignored', () => {
		setup(true);
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false in dev mode when the code is not in the set', () => {
		setup(true);
		ignore_map.set(node, [new Set(['some_other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false (strictly a boolean) for a node not in the map', () => {
		setup(true);
		expect(is_ignored({}, 'anything')).toBe(false);
	});

	it('returns true if any of the sets in the array contains the code', () => {
		setup(true);
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'target']), new Set()]);
		expect(is_ignored(node, 'target')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
	});

	it('returns false when the array of sets is empty', () => {
		setup(true);
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		setup(true);
		const other = {};
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(true);
		expect(is_ignored(other, 'code')).toBe(false);
	});

	it('toggles with dev flag after reset', () => {
		setup(true);
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(true);
		reset({
			dev: false,
			filename: 'Component.svelte',
			warning_filter: () => true,
			warningFilter: () => true
		});
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});
});
