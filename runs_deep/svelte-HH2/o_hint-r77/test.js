import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		dev,
		filename: 'test.svelte',
		warning_filter: () => true
	});
	adjust({ dev, runes: false });
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('sets up dev mode for the tests', () => {
		expect(state.dev).toBe(true);
	});

	it('returns true when the node has a set containing the code (dev mode)', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node has sets but none contain the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'baz')).toBe(false);
	});

	it('returns false for a node not in the ignore map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar']), new Set(['baz'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
		expect(is_ignored(node, 'bar')).toBe(true);
		expect(is_ignored(node, 'baz')).toBe(true);
		expect(is_ignored(node, 'qux')).toBe(false);
	});

	it('returns false when the node has an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false when the sets are empty', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['foo'])]);
		ignore_map.set(b, [new Set(['bar'])]);
		expect(is_ignored(a, 'foo')).toBe(true);
		expect(is_ignored(a, 'bar')).toBe(false);
		expect(is_ignored(b, 'bar')).toBe(true);
		expect(is_ignored(b, 'foo')).toBe(false);
	});

	it('returns a boolean true/false in dev mode', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(typeof is_ignored(node, 'foo')).toBe('boolean');
		expect(typeof is_ignored(node, 'nope')).toBe('boolean');
		expect(typeof is_ignored({}, 'foo')).toBe('boolean');
	});

	it('returns falsy when not in dev mode, even if the code is ignored', () => {
		setup(false);
		expect(state.dev).toBeFalsy();
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBeFalsy();
	});

	it('is sensitive to dev being toggled', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
		adjust({ dev: false, runes: false });
		expect(is_ignored(node, 'foo')).toBeFalsy();
		adjust({ dev: true, runes: false });
		expect(is_ignored(node, 'foo')).toBe(true);
	});
});
