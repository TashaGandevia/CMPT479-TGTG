import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(dev) {
	const state = {
		dev,
		filename: 'test.svelte',
		rootDir: undefined,
		runes: false,
		warningFilter: () => true
	};
	reset(state);
	try {
		adjust(state);
	} catch {
		// adjust may require different state; reset should already have set dev
	}
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
	});

	it('returns false for a node not in the ignore map', () => {
		const node = {};
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns true when the code is in one of the ignore sets', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar', 'baz'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
		expect(is_ignored(node, 'baz')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'qux')).toBe(false);
	});

	it('returns false for an empty list of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['foo'])]);
		expect(is_ignored(a, 'foo')).toBe(true);
		expect(is_ignored(b, 'foo')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		expect(is_ignored(node, 'foo')).toBe(false);
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});
});
