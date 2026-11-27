import { describe, it, expect, beforeEach } from 'vitest';
import {
	is_ignored,
	ignore_map,
	reset,
	adjust
} from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	reset({ warning: () => true, filename: 'test.svelte' });
	adjust({ dev: value, filename: 'test.svelte' });
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
	});

	it('returns true when dev is on and a set contains the code', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'baz')).toBe(false);
	});

	it('returns true when any one of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar', 'baz'])]);
		expect(is_ignored(node, 'baz')).toBe(true);
		expect(is_ignored(node, 'foo')).toBe(true);
	});

	it('returns false for a node not in the map', () => {
		const known = {};
		const unknown = {};
		ignore_map.set(known, [new Set(['foo'])]);
		expect(is_ignored(unknown, 'foo')).toBe(false);
	});

	it('returns false for an empty snapshot array', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false for sets that are empty', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('distinguishes nodes by identity', () => {
		const a = { type: 'X' };
		const b = { type: 'X' };
		ignore_map.set(a, [new Set(['foo'])]);
		expect(is_ignored(a, 'foo')).toBe(true);
		expect(is_ignored(b, 'foo')).toBe(false);
	});

	it('returns false when dev is off even if the code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});
});
