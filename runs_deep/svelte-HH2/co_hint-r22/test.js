import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	try {
		state.reset({ dev: value, filename: 'Test.svelte', runes: false });
	} catch {
		// ignore, fall back to adjust only
	}
	state.adjust({ dev: value, runes: false });
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('returns true when dev is on and the code is in one of the ignore sets', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'baz')).toBe(false);
	});

	it('returns false for a node that is not in the map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
	});

	it('returns false for an empty snapshot array', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('distinguishes between nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		ignore_map.set(b, [new Set(['y'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(a, 'y')).toBe(false);
		expect(is_ignored(b, 'y')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('returns a falsy value when dev is off even if the code is ignored', () => {
		const node = {};
		set_dev(false);
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBeFalsy();
	});

	it('returns a boolean (not the raw value) when dev is on', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(typeof is_ignored(node, 'foo')).toBe('boolean');
		expect(typeof is_ignored(node, 'bar')).toBe('boolean');
	});
});
