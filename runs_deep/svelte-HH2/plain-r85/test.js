import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	const state = {
		dev: value,
		runes: false,
		filename: 'test.svelte',
		warning: () => true,
		warning_filter: () => true
	};
	reset(state);
	adjust(state);
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns false for an empty list of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('checks all sets in the stack', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b', 'code_c'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_b')).toBe(true);
		expect(is_ignored(node, 'code_c')).toBe(true);
		expect(is_ignored(node, 'code_d')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		set_dev(false);
		// reset clears the map, so re-add after changing mode
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(typeof is_ignored(node, 'code_a')).toBe('boolean');
		expect(typeof is_ignored(node, 'nope')).toBe('boolean');
		expect(typeof is_ignored({}, 'nope')).toBe('boolean');
	});
});
