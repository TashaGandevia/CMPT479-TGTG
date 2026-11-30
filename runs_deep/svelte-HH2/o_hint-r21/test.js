import { describe, it, expect } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({ dev, filename: 'test.svelte', warning: () => true });
	ignore_map.clear();
}

describe('is_ignored', () => {
	it('returns true in dev mode when the node has the code ignored', () => {
		setup(true);
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set for the node', () => {
		setup(true);
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'other_code')).toBe(false);
	});

	it('returns false for a node that is not in the map', () => {
		setup(true);
		const node = {};
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for a different node object even with identical shape', () => {
		setup(true);
		const a = { type: 'X' };
		const b = { type: 'X' };
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns true if any of the sets in the list contains the code', () => {
		setup(true);
		const node = {};
		ignore_map.set(node, [new Set(['first']), new Set(['second', 'third'])]);
		expect(is_ignored(node, 'first')).toBe(true);
		expect(is_ignored(node, 'third')).toBe(true);
		expect(is_ignored(node, 'fourth')).toBe(false);
	});

	it('returns false when the list of sets is empty', () => {
		setup(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		setup(false);
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns a strict boolean', () => {
		setup(true);
		const node = {};
		expect(is_ignored(node, 'code')).toBe(false);
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(true);
	});
});
