import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	reset({
		dev: value,
		filename: 'test.svelte',
		rootDir: undefined,
		warningFilter: () => true,
		runes: false
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('returns true when dev is on and the node has the code ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in the ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns true if any set in the list contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y']), new Set(['target'])]);
		expect(is_ignored(node, 'target')).toBe(true);
	});

	it('returns false when the list is empty', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'target')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns false when dev is false even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		set_dev(false);
		// reset may clear the map; re-add after resetting
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'code')).toBe(false);
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(true);
		expect(typeof is_ignored(node, 'nope')).toBe('boolean');
	});
});
