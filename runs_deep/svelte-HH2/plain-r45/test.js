import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	adjust({ dev: value, runes: false });
}

describe('is_ignored', () => {
	beforeEach(() => {
		reset({ warning_filter: () => true, filename: 'test.svelte' });
		ignore_map.clear();
		setDev(true);
	});

	it('returns true in dev mode when a set in the node ignore list has the code', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'baz')).toBe(false);
	});

	it('returns true if any one of multiple sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'bar')).toBe(true);
		expect(is_ignored(node, 'foo')).toBe(true);
	});

	it('returns false for a node that is not in the map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false for an empty ignore list', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false when the only set is empty', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		setDev(false);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'nope')).toBe(false);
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
});
