import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	state.adjust({ dev: value });
	if (state.dev !== value) {
		try {
			state.reset({ filename: 'test.svelte', dev: value, warning_filter: () => true });
		} catch {
			// ignore
		}
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	afterEach(() => {
		ignore_map.clear();
		set_dev(false);
	});

	it('returns true in dev mode when the node has a matching ignore code', () => {
		set_dev(true);
		expect(state.dev).toBe(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'baz')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'bar')).toBe(true);
		expect(is_ignored(node, 'foo')).toBe(true);
	});

	it('returns false for a node not in the map', () => {
		set_dev(true);
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false when not in dev mode even if the code matches', () => {
		set_dev(false);
		expect(state.dev).toBeFalsy();
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('always returns a boolean', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(typeof is_ignored(node, 'foo')).toBe('boolean');
		expect(typeof is_ignored({}, 'foo')).toBe('boolean');
		set_dev(false);
		expect(typeof is_ignored(node, 'foo')).toBe('boolean');
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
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
