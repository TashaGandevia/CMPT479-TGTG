import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	const s = {
		dev: value,
		runes: false,
		filename: 'test.svelte',
		component_name: 'Test',
		warning_filter: () => true
	};
	try {
		state.reset(s);
	} catch (e) {
		// ignore, fall back to adjust only
	}
	try {
		state.adjust(s);
	} catch (e) {
		// ignore
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		state.ignore_map.clear();
	});

	it('returns true when dev is on and the node has a matching code', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(state.dev).toBe(true);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node is not in the map', () => {
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for an empty stack', () => {
		const node = {};
		state.ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any set in the stack contains the code', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('distinguishes between nodes', () => {
		const n1 = {};
		const n2 = {};
		state.ignore_map.set(n1, [new Set(['x'])]);
		state.ignore_map.set(n2, [new Set(['y'])]);
		expect(is_ignored(n1, 'x')).toBe(true);
		expect(is_ignored(n1, 'y')).toBe(false);
		expect(is_ignored(n2, 'y')).toBe(true);
		expect(is_ignored(n2, 'x')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored({}, 'x')).toBe(false);
	});

	it('returns false when dev is off even if the code is ignored', () => {
		const node = {};
		set_dev(false);
		state.ignore_map.set(node, [new Set(['x'])]);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
