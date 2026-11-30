import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	const s = {
		filename: 'test.svelte',
		dev,
		generate: 'client',
		runes: false,
		warning_filter: () => true,
		warningFilter: () => true
	};
	state.reset(s);
	state.adjust(s);
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
		ignore_map.clear();
	});

	it('returns true when dev is on and the code is in one of the ignore sets', () => {
		expect(state.dev).toBe(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'baz')).toBe(false);
	});

	it('checks across multiple sets', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
		expect(is_ignored(node, 'bar')).toBe(true);
	});

	it('returns false when the node is not in the map', () => {
		const node = {};
		const other = {};
		ignore_map.set(other, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false for an empty ignore list', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false when the sets are empty', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('distinguishes nodes by identity', () => {
		const a = { type: 'X' };
		const b = { type: 'X' };
		ignore_map.set(a, [new Set(['foo'])]);
		expect(is_ignored(a, 'foo')).toBe(true);
		expect(is_ignored(b, 'foo')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		expect(is_ignored(node, 'foo')).toBe(false);
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
	});

	it('returns false when dev is off even if the code is ignored', () => {
		const node = {};
		setup(false);
		expect(state.dev).toBe(false);
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});
});
