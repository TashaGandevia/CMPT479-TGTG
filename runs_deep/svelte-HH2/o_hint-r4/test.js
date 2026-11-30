import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	const base = {
		filename: 'test.svelte',
		dev: value,
		runes: true,
		warning_filter: () => true,
		component_name: 'Test',
		source: ''
	};
	try {
		state.reset(base);
	} catch (e) {
		// ignore
	}
	try {
		state.adjust(base);
	} catch (e) {
		// ignore
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('returns true when dev is on and the code is in one of the sets', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(state.dev).toBe(true);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'baz')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'bar')).toBe(true);
		expect(is_ignored(node, 'foo')).toBe(true);
	});

	it('returns false for a node not in the map', () => {
		ignore_map.set({}, [new Set(['foo'])]);
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		expect(is_ignored(node, 'foo')).toBe(false);
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
	});

	it('returns false when dev is off even if the code is ignored', () => {
		const node = {};
		set_dev(false);
		ignore_map.set(node, [new Set(['foo'])]);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'foo')).toBe(false);
	});
});
