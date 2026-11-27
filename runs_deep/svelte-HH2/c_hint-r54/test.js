import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	const opts = {
		source: '',
		filename: 'Test.svelte',
		dev: value,
		runes: false,
		warning: () => true,
		warning_filter: () => true,
		warningFilter: () => true
	};
	state.reset(opts);
	if (state.dev !== value) {
		try {
			state.adjust(opts);
		} catch {
			// ignore
		}
	}
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		setDev(true);
	});

	it('returns true when node has a matching code in dev mode', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(state.dev).toBe(true);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when node has no entry in the map', () => {
		expect(is_ignored({ type: 'Other' }, 'some_code')).toBe(false);
	});

	it('returns false when code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('returns true when code is in any one of several sets', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('returns false when not in dev mode even if code is present', () => {
		setDev(false);
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(state.dev).toBe(false);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});
});
