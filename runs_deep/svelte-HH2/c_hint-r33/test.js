import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map, adjust } = state;

function setDev(value) {
	adjust({ dev: value, runes: true, component_name: 'Test', filename: 'test.svelte' });
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true when dev is enabled and the node has the code ignored', () => {
		setDev(true);
		expect(state.dev).toBe(true);
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false for a code that is not in any set', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for a node that is not in the map', () => {
		setDev(true);
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns true when any of several sets contains the code', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y']), new Set(['z', 'code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false when dev is disabled even if the code is ignored', () => {
		setDev(false);
		expect(state.dev).toBe(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(typeof is_ignored(node, 'code_a')).toBe('boolean');
		expect(typeof is_ignored({}, 'code_a')).toBe('boolean');
	});

	it('distinguishes between different nodes', () => {
		setDev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});
});
