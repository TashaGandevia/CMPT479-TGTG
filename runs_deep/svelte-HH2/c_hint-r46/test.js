import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		reset({ filename: 'test.svelte', dev: true });
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has the code ignored', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node has no entry in the ignore map', () => {
		const node = { type: 'Fragment' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any of the sets', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for an empty list of ignore sets', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any one of multiple sets contains the code', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const node1 = { type: 'A' };
		const node2 = { type: 'B' };
		ignore_map.set(node1, [new Set(['x'])]);
		expect(is_ignored(node1, 'x')).toBe(true);
		expect(is_ignored(node2, 'x')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		reset({ filename: 'test.svelte', dev: false });
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored({}, 'x')).toBe(false);
	});
});
