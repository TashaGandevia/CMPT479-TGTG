import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
	is_ignored,
	ignore_map,
	adjust,
	push_ignore,
	pop_ignore,
	get_ignore_snapshot
} from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	adjust({ dev: value, filename: 'test.svelte', runes: true });
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	afterEach(() => {
		ignore_map.clear();
		set_dev(false);
	});

	it('returns true when the node has a matching code in dev mode', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in the ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false when node is not in the ignore map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false for an unknown node even if another node has the code', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['foo'])]);
		expect(is_ignored(b, 'foo')).toBe(false);
		expect(is_ignored(a, 'foo')).toBe(true);
	});

	it('returns false when not in dev mode, even if code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		set_dev(false);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('checks across multiple sets and finds a match in any of them', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('works with snapshots created from push_ignore', () => {
		const node = {};
		push_ignore(['x', 'y']);
		ignore_map.set(node, get_ignore_snapshot());
		pop_ignore();
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(typeof is_ignored(node, 'foo')).toBe('boolean');
		expect(typeof is_ignored(node, 'nope')).toBe('boolean');
		expect(typeof is_ignored({}, 'foo')).toBe('boolean');
	});
});
