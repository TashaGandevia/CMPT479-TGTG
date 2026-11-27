import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		dev,
		filename: 'test.svelte',
		rootDir: undefined,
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

	it('returns true in dev mode when the code is in an ignore set for the node', () => {
		setup(true);
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false in dev mode when the code is not in any set', () => {
		setup(true);
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false when the node has no entry in ignore_map', () => {
		setup(true);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for a different node than the one registered', () => {
		setup(true);
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored({ type: 'Other' }, 'some_code')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is registered', () => {
		setup(false);
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		setup(true);
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		setup(true);
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns a strict boolean', () => {
		setup(true);
		expect(is_ignored(node, 'a')).toBe(false);
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		setup(false);
		expect(is_ignored(node, 'a')).toBe(false);
	});
});
