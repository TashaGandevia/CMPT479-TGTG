import { describe, it, expect, beforeEach } from 'vitest';
import {
	is_ignored,
	ignore_map,
	adjust,
	reset
} from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	adjust({ dev: value, generate: 'client' });
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	it('returns true when node has a matching ignore code in dev mode', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false when node is not in the map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code matches', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		set_dev(false);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('checks across multiple sets in the stack', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty list of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('distinguishes nodes by identity', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['foo'])]);
		expect(is_ignored(a, 'foo')).toBe(true);
		expect(is_ignored(b, 'foo')).toBe(false);
	});

	it('reflects dev mode toggling', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		set_dev(false);
		expect(is_ignored(node, 'foo')).toBe(false);
		set_dev(true);
		expect(is_ignored(node, 'foo')).toBe(true);
	});
});
