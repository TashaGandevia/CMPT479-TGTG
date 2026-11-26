import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	const s = {
		dev: value,
		filename: 'test.svelte',
		rootDir: undefined,
		runes: false,
		warning_filter: () => true
	};
	try {
		state.reset(s);
	} catch {
		// ignore, fall back to adjust below
	}
	if (state.dev !== value) {
		state.adjust(s);
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		state.ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		const node = { type: 'Fragment' };
		state.ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(state.dev).toBe(true);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		const node = {};
		const other = {};
		state.ignore_map.set(other, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		const node = {};
		state.ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns true if any one of several sets contains the code', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false when dev is false even if the code is ignored', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['foo'])]);
		set_dev(false);
		expect(state.dev).toBe(false);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('distinguishes nodes by identity', () => {
		const a = { type: 'X' };
		const b = { type: 'X' };
		state.ignore_map.set(a, [new Set(['foo'])]);
		expect(is_ignored(a, 'foo')).toBe(true);
		expect(is_ignored(b, 'foo')).toBe(false);
	});

	it('returns a boolean', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['foo'])]);
		expect(typeof is_ignored(node, 'foo')).toBe('boolean');
		expect(typeof is_ignored({}, 'foo')).toBe('boolean');
	});
});
