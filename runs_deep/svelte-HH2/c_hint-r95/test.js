import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	try {
		state.reset({
			dev: value,
			filename: 'test.svelte',
			rootDir: undefined,
			warningFilter: () => true
		});
	} catch (e) {
		// ignore, try adjust below
	}
	if (state.dev !== value) {
		try {
			state.adjust({ dev: value, runes: false });
		} catch (e) {
			// ignore
		}
	}
	if (state.dev !== value) {
		throw new Error('Unable to set dev state for test');
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when node has a set containing the code', () => {
		set_dev(true);
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when not in dev mode even if code is ignored', () => {
		set_dev(false);
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for a node not in the ignore map', () => {
		set_dev(true);
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['other']), new Set(['another'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of the sets contains the code', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false for an empty array of sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns a strict boolean', () => {
		set_dev(true);
		const node = {};
		expect(is_ignored(node, 'c')).toBe(false);
		ignore_map.set(node, [new Set(['c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['c'])]);
		expect(is_ignored(a, 'c')).toBe(true);
		expect(is_ignored(b, 'c')).toBe(false);
	});
});
