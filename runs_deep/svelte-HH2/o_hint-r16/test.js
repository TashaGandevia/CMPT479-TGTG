import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	const opts = {
		dev: value,
		filename: 'test.svelte',
		rootDir: undefined,
		warningFilter: () => true,
		warning_filter: () => true,
		runes: false,
		component_name: 'Test'
	};
	state.reset(opts);
	state.adjust(opts);
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('has dev enabled in test setup', () => {
		expect(state.dev).toBe(true);
	});

	it('returns true when the node has a set containing the code', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node has sets but none contain the code', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'baz')).toBe(false);
	});

	it('returns true when any one of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar']), new Set(['baz'])]);
		expect(is_ignored(node, 'baz')).toBe(true);
		expect(is_ignored(node, 'foo')).toBe(true);
		expect(is_ignored(node, 'bar')).toBe(true);
	});

	it('returns false for a node that is not in the map', () => {
		const node = {};
		const other = {};
		ignore_map.set(other, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false for empty sets', () => {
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

	it('returns strict booleans', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false when dev is disabled even if the code is ignored', () => {
		const node = {};
		set_dev(false);
		ignore_map.set(node, [new Set(['foo'])]);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'foo')).toBe(false);
	});
});
