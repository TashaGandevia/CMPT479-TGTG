import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	try {
		state.adjust({ dev: value, runes: false, warning: () => true });
	} catch (e) {
		// ignore, try fallback below
	}
	if (state.dev !== value) {
		try {
			state.reset({
				dev: value,
				filename: 'test.svelte',
				warning: () => true,
				source: ''
			});
		} catch (e) {
			// ignore
		}
	}
	if (state.dev !== value) {
		throw new Error('could not set dev state to ' + value);
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		setDev(true);
		ignore_map.clear();
	});

	it('returns true when dev is on and a code set contains the code', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false for a node not present in the map', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false for an entry with an empty array', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'd'])]);
		expect(is_ignored(node, 'd')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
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

	it('returns false when dev is off even if the code is ignored', () => {
		const node = {};
		setDev(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored({}, 'x')).toBe(false);
		setDev(false);
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
