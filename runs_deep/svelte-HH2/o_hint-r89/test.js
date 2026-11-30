import { describe, it, expect, afterEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	try {
		state.adjust({ dev: value, runes: false, filename: 'test.svelte' });
	} catch {
		// ignore
	}
	if (state.dev !== value) {
		try {
			state.reset({ dev: value, filename: 'test.svelte', warning: () => true });
		} catch {
			// ignore
		}
	}
	if (state.dev !== value) {
		try {
			state.reset({ dev: value, filename: 'test.svelte', warning: () => true });
			state.adjust({ dev: value });
		} catch {
			// ignore
		}
	}
	return state.dev === value;
}

describe('is_ignored', () => {
	afterEach(() => {
		state.ignore_map.clear();
		set_dev(false);
	});

	it('returns false for a node that is not in the ignore map (dev mode)', () => {
		expect(set_dev(true)).toBe(true);
		expect(is_ignored({ type: 'Unknown' }, 'some_code')).toBe(false);
	});

	it('returns true when the node has a set containing the code (dev mode)', () => {
		expect(set_dev(true)).toBe(true);
		const node = { type: 'Fragment' };
		state.ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set (dev mode)', () => {
		expect(set_dev(true)).toBe(true);
		const node = {};
		state.ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		expect(set_dev(true)).toBe(true);
		const node = {};
		state.ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
	});

	it('returns false for an empty list of sets', () => {
		expect(set_dev(true)).toBe(true);
		const node = {};
		state.ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		expect(set_dev(true)).toBe(true);
		const n1 = {};
		const n2 = {};
		state.ignore_map.set(n1, [new Set(['a'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		expect(set_dev(false)).toBe(true);
		const node = {};
		state.ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('always returns a boolean', () => {
		expect(set_dev(true)).toBe(true);
		const node = {};
		state.ignore_map.set(node, [new Set(['a'])]);
		expect(typeof is_ignored(node, 'a')).toBe('boolean');
		expect(typeof is_ignored({}, 'a')).toBe('boolean');
		set_dev(false);
		expect(typeof is_ignored(node, 'a')).toBe('boolean');
	});
});
