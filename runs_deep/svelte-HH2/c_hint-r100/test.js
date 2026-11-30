import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	try {
		state.reset({ warning: () => true, filename: 'test.svelte', dev: value });
	} catch (e) {
		// ignore, fall back to adjust below
	}
	if (!!state.dev !== value) {
		try {
			state.adjust({ dev: value, runes: true });
		} catch (e) {
			// ignore
		}
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('returns true when the node has a set containing the code (dev mode)', () => {
		expect(state.dev).toBe(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('returns true if any of the sets in the list contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for a node not in the ignore map', () => {
		ignore_map.set({}, [new Set(['a'])]);
		expect(is_ignored({}, 'a')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns false when sets are empty', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['x'])]);
		ignore_map.set(n2, [new Set(['y'])]);
		expect(is_ignored(n1, 'x')).toBe(true);
		expect(is_ignored(n1, 'y')).toBe(false);
		expect(is_ignored(n2, 'y')).toBe(true);
		expect(is_ignored(n2, 'x')).toBe(false);
	});

	it('returns a boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		expect(typeof is_ignored(node, 'a')).toBe('boolean');
		expect(typeof is_ignored(node, 'b')).toBe('boolean');
		expect(typeof is_ignored({}, 'b')).toBe('boolean');
	});

	it('returns falsy when not in dev mode, even if the code is ignored', () => {
		set_dev(false);
		expect(state.dev).toBeFalsy();
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBeFalsy();
	});
});
