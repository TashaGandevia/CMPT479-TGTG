import { describe, it, expect, beforeEach } from 'vitest';
import {
	is_ignored,
	ignore_map,
	reset,
	adjust
} from '../packages/svelte/src/compiler/state.js';

function set_dev(dev) {
	try {
		reset({ dev, filename: 'test.svelte', warning_filter: () => true, warningFilter: () => true });
	} catch (e) {
		// ignore, adjust may set dev instead
	}
	try {
		adjust({ dev, runes: false, generate: 'client' });
	} catch (e) {
		// ignore
	}
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
	});

	it('returns true in dev mode when the node has a set containing the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false when the node is not in the map', () => {
		const node = {};
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false for a different node than the one registered', () => {
		const node = {};
		const other = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(other, 'foo')).toBe(false);
	});

	it('returns true if any of multiple sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns a boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(typeof is_ignored(node, 'foo')).toBe('boolean');
		expect(typeof is_ignored({}, 'foo')).toBe('boolean');
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});
});
