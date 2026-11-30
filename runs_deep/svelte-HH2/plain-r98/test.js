import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		reset({ dev: true, filename: 'test.svelte', warningFilter: () => true });
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false for a node that is not in the map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns true when any of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false when the snapshot array is empty', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('does not leak ignores between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		reset({ dev: false, filename: 'test.svelte', warningFilter: () => true });
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
		expect(typeof is_ignored({}, 'x')).toBe('boolean');
	});
});
