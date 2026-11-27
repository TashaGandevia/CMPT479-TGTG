import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	try {
		state.adjust({ dev: value, runes: false });
	} catch {
		// ignore
	}
	if (!!state.dev !== value) {
		try {
			state.reset({ dev: value, filename: 'test.svelte' });
		} catch {
			// ignore
		}
		try {
			state.adjust({ dev: value, runes: false });
		} catch {
			// ignore
		}
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	it('returns true when the node has a set containing the code (dev mode)', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(state.dev).toBe(true);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node is not in the ignore map', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('returns true if any one of multiple sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false when the node has an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('does not mix up different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		ignore_map.set(b, [new Set(['y'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(a, 'y')).toBe(false);
		expect(is_ignored(b, 'y')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('returns a falsy value when not in dev mode, even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		set_dev(false);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'a')).toBeFalsy();
	});

	it('returns a boolean in dev mode', () => {
		const node = {};
		expect(typeof is_ignored(node, 'a')).toBe('boolean');
		ignore_map.set(node, [new Set(['a'])]);
		expect(typeof is_ignored(node, 'a')).toBe('boolean');
	});
});
