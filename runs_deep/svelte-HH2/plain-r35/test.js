import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function setDev(value) {
	try {
		state.reset({
			dev: value,
			filename: 'test.svelte',
			source: '',
			warning_filter: () => true,
			rootDir: undefined
		});
	} catch {
		// ignore, fall back to adjust below
	}
	if (state.dev !== value) {
		try {
			state.adjust({ dev: value, runes: false });
		} catch {
			// ignore
		}
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		setDev(true);
		state.ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(state.dev).toBe(true);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node has no entry in the ignore map', () => {
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for an empty list of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any set in the stack contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'd'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(true);
		expect(is_ignored(node, 'e')).toBe(false);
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

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		setDev(false);
		expect(state.dev).toBeFalsy();
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('returns strict booleans', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'x')).toBe(false);
	});
});
