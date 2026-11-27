import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		dev,
		filename: 'App.svelte',
		rootDir: undefined,
		warningFilter: () => true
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

	it('returns false in dev mode when the code is not ignored', () => {
		setup(true);
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'some_other_code')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		setup(true);
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored({ type: 'Other' }, 'code')).toBe(false);
	});

	it('returns false when dev is false even if the code is ignored', () => {
		setup(false);
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns true if any set in the stack contains the code', () => {
		setup(true);
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'd'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(true);
		expect(is_ignored(node, 'e')).toBe(false);
	});

	it('returns false for an empty stack of ignores', () => {
		setup(true);
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns false for sets that are empty', () => {
		setup(true);
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'code')).toBe(false);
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

	it('returns a boolean', () => {
		setup(true);
		expect(is_ignored(node, 'code')).toBe(false);
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(true);
	});
});
