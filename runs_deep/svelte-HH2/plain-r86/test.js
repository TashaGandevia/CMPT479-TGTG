import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	try {
		state.reset({ warning: undefined, filename: 'test.svelte', dev: value });
	} catch {
		// ignore, some versions have a different reset signature
	}
	try {
		state.adjust({ dev: value, rootDir: undefined, runes: false });
	} catch {
		// ignore, some versions have a different adjust signature
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('returns true when the node has an ignore set containing the code (dev mode)', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'other_code')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		const node = {};
		const other = {};
		ignore_map.set(other, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns true if any of several ignore sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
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

	it('returns a strict boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(false);
		expect(is_ignored({}, 'y')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
