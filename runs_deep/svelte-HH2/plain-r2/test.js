import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function init(dev) {
	reset({
		dev,
		filename: 'test.svelte',
		source: '',
		warning: () => true,
		warningFilter: () => true
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	let node;

	beforeEach(() => {
		node = { type: 'Fragment' };
	});

	it('returns false when dev is false even if code is ignored', () => {
		init(false);
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns true in dev mode when code is in an ignore set for the node', () => {
		init(true);
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false in dev mode when code is not in any ignore set', () => {
		init(true);
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false when node has no entry in ignore_map', () => {
		init(true);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false when the node has an empty ignore list', () => {
		init(true);
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		init(true);
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'some_code']), new Set()]);
		expect(is_ignored(node, 'some_code')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'zzz')).toBe(false);
	});

	it('does not leak ignores between different nodes', () => {
		init(true);
		const other = { type: 'Other' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(other, 'some_code')).toBe(false);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('always returns a strict boolean', () => {
		init(true);
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		init(false);
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
