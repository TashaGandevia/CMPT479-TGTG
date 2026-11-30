import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	try {
		state.adjust({
			dev: value,
			runes: false,
			filename: 'test.svelte',
			warning_filter: () => true
		});
	} catch {
		// ignore, try fallback below
	}
	if (state.dev !== value) {
		try {
			state.reset({
				dev: value,
				filename: 'test.svelte',
				warning_filter: () => true
			});
		} catch {
			// ignore
		}
		try {
			state.adjust({
				dev: value,
				runes: false,
				filename: 'test.svelte',
				warning_filter: () => true
			});
		} catch {
			// ignore
		}
	}
	expect(state.dev).toBe(value);
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
	});

	it('returns true when node has a matching ignored code in dev mode', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false for a node that is not in the map', () => {
		const node = {};
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false for an empty ignore stack', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		ignore_map.set(b, [new Set(['y'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(a, 'y')).toBe(false);
		expect(is_ignored(b, 'y')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('returns false when not in dev mode even if code is ignored', () => {
		const node = {};
		set_dev(false);
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});
});
