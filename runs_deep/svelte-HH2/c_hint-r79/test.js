import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	try {
		state.reset({ warning: () => true, filename: 'test.svelte', dev: value });
	} catch (e) {
		// ignore, fall back to adjust below
	}
	if (state.dev !== value) {
		state.adjust({
			dev: value,
			runes: true,
			warning: () => true,
			warning_filter: () => true,
			component_name: 'Test',
			filename: 'test.svelte'
		});
	}
	if (state.dev !== value) {
		throw new Error('could not set dev flag to ' + value);
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('returns true in dev mode when the code is in one of the ignore sets', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false when the node is not in the map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false for a different node than the one registered', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['foo'])]);
		expect(is_ignored(b, 'foo')).toBe(false);
		expect(is_ignored(a, 'foo')).toBe(true);
	});

	it('checks all sets in the array', () => {
		const node = {};
		ignore_map.set(node, [new Set(['one']), new Set(['two', 'three'])]);
		expect(is_ignored(node, 'one')).toBe(true);
		expect(is_ignored(node, 'three')).toBe(true);
		expect(is_ignored(node, 'four')).toBe(false);
	});

	it('returns false for an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false for empty sets', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(false);
		expect(is_ignored({}, 'y')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		set_dev(false);
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});
});
