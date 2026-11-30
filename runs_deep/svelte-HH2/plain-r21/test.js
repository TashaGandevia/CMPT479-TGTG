import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	state.reset({ dev: value, filename: 'test.svelte' });
	if (state.dev !== value) {
		state.adjust({ dev: value, runes: false });
	}
	// reset may clear the map; ensure clean state afterwards
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
	});

	it('returns true when dev is on and the code is in an ignore set for the node', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(state.dev).toBe(true);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node is not in the ignore map', () => {
		const node = {};
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('returns true if any of the sets contains the code', () => {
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

	it('returns false when dev is off even if the code is ignored', () => {
		const node = {};
		set_dev(false);
		ignore_map.set(node, [new Set(['a'])]);
		expect(state.dev).toBe(false);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		expect(typeof is_ignored(node, 'a')).toBe('boolean');
		expect(typeof is_ignored(node, 'b')).toBe('boolean');
		expect(typeof is_ignored({}, 'a')).toBe('boolean');
		set_dev(false);
		expect(typeof is_ignored(node, 'a')).toBe('boolean');
	});
});
