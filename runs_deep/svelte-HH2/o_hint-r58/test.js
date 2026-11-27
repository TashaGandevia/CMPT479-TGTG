import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({ filename: 'test.svelte', rootDir: undefined, warning: () => true, warningFilter: () => true });
	adjust({ dev, runes: false, generate: 'client' });
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('sets dev flag as expected by setup', () => {
		expect(state.dev).toBe(true);
	});

	it('returns true when node has a matching ignored code in dev mode', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when code is not in the ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false for a node not in the map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns true if any of multiple sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'z'])]);
		expect(is_ignored(node, 'z')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'w')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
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
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false when not in dev mode even if code is ignored', () => {
		setup(false);
		expect(state.dev).toBeFalsy();
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});
});
