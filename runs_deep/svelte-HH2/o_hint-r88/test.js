import { describe, it, expect } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	reset({
		warning: () => true,
		filename: 'test.svelte',
		dev: value
	});
	adjust({
		dev: value,
		runes: false,
		component_name: 'Test'
	});
}

describe('is_ignored', () => {
	it('returns true in dev mode when the node has the code ignored', () => {
		setDev(true);
		expect(state.dev).toBe(true);
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false in dev mode when the code is not in the ignore set', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false for a node not in the ignore map', () => {
		setDev(true);
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns false when the ignore list is empty', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('finds the code in any of the sets in the list', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		setDev(false);
		expect(state.dev).toBeFalsy();
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		setDev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('always returns a boolean', () => {
		setDev(true);
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		setDev(false);
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
	});
});
