import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	const s = {
		filename: 'Test.svelte',
		rootDir: undefined,
		warning_filter: () => true,
		dev: value,
		runes: false,
		component_name: 'Test'
	};
	state.reset(s);
	state.adjust(s);
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		state.ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		const node = { type: 'Foo' };
		state.ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Foo' };
		state.ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'b')).toBe(false);
	});

	it('returns false when the node is not in the map', () => {
		expect(is_ignored({ type: 'Unknown' }, 'a')).toBe(false);
	});

	it('returns false for an empty list of ignore sets', () => {
		const node = {};
		state.ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('checks across multiple sets', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const n1 = {};
		const n2 = {};
		state.ignore_map.set(n1, [new Set(['a'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('always returns a boolean', () => {
		expect(is_ignored({}, 'a')).toBe(false);
		const node = {};
		state.ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		set_dev(false);
		state.ignore_map.set(node, [new Set(['a'])]);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'a')).toBe(false);
	});
});
