import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	try {
		state.adjust({ dev: value, runes: false });
	} catch (e) {
		// ignore, fall back below
	}
	if (state.dev !== value) {
		try {
			state.reset({ dev: value, filename: 'test.svelte', warning: () => true });
		} catch (e) {
			// ignore
		}
	}
	if (state.dev !== value) {
		try {
			state.reset({ dev: value, filename: 'test.svelte', warning_filter: () => true });
		} catch (e) {
			// ignore
		}
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		setDev(true);
		expect(state.dev).toBe(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false in dev mode when the code is not ignored', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false in dev mode when the node is not in the map', () => {
		setDev(true);
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('matches if any set in the node list contains the code', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'd'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		setDev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['foo'])]);
		expect(is_ignored(a, 'foo')).toBe(true);
		expect(is_ignored(b, 'foo')).toBe(false);
	});

	it('is falsy when not in dev mode even if the code is ignored', () => {
		setDev(false);
		expect(state.dev).toBe(false);
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBeFalsy();
	});
});
