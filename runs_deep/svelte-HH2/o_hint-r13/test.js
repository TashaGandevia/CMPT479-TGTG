import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		source: '',
		filename: '/project/src/Component.svelte',
		rootDir: '/project',
		dev,
		warningFilter: () => true,
		warning: () => true
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	let node;

	beforeEach(() => {
		node = { type: 'Fragment' };
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		setup(true);
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when dev is false even if the code is ignored', () => {
		setup(false);
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		setup(true);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		setup(true);
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when any of several sets contains the code', () => {
		setup(true);
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'some_code']), new Set()]);
		expect(is_ignored(node, 'some_code')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'zzz')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		setup(true);
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('only applies to the specific node', () => {
		setup(true);
		const other = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(other, 'code')).toBe(false);
		expect(is_ignored(node, 'code')).toBe(true);
	});

	it('always returns a boolean', () => {
		setup(true);
		expect(is_ignored(node, 'code')).toBe(false);
		setup(false);
		expect(is_ignored(node, 'code')).toBe(false);
	});
});
