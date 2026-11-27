import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	reset({ dev: value, filename: 'test.svelte' });
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
	});

	it('returns true when dev is on and the code is in an ignore set for the node', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'other_code')).toBe(false);
	});

	it('returns false (strictly boolean) for a node not in the map', () => {
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns true if any of the sets in the stack contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['first']), new Set(['second', 'third'])]);
		expect(is_ignored(node, 'first')).toBe(true);
		expect(is_ignored(node, 'third')).toBe(true);
		expect(is_ignored(node, 'fourth')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns false when dev is off even if the code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});
});
