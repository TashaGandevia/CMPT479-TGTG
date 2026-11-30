import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	if (state.dev === value) return;
	try {
		state.adjust({ dev: value, runes: false });
	} catch (e) {
		// ignore, try reset below
	}
	if (state.dev !== value) {
		try {
			state.reset({ dev: value, filename: 'test.svelte', warning: () => true });
		} catch (e) {
			// ignore
		}
	}
	if (state.dev !== value) {
		throw new Error('Unable to set dev flag to ' + value);
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns false when dev is false even if the code is ignored', () => {
		setDev(false);
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for a node not in the ignore map', () => {
		setDev(true);
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns true when a code set contains the code', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['other'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when any of several sets contains the code', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty array of sets', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		setDev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('always returns a boolean', () => {
		setDev(true);
		expect(is_ignored({}, 'x')).toBe(false);
		setDev(false);
		expect(is_ignored({}, 'x')).toBe(false);
	});
});
