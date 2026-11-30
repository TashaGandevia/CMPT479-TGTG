import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function do_reset(dev) {
	reset({
		warning_filter: () => true,
		filename: 'test.svelte',
		dev,
		runes: true,
		rootDir: undefined
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		do_reset(true);
		ignore_map.clear();
	});

	it('returns true when dev is on and the code is in an ignore set for the node', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not ignored for the node', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('checks every set in the list', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b', 'code_c'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_c')).toBe(true);
		expect(is_ignored(node, 'code_d')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['code_a'])]);
		expect(is_ignored(n1, 'code_a')).toBe(true);
		expect(is_ignored(n2, 'code_a')).toBe(false);
	});

	it('returns false when dev is false even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		do_reset(false);
		// reset clears the map, so re-add
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
