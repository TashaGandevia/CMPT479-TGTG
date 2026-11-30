import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	try {
		state.reset({
			dev: value,
			filename: 'test.svelte',
			warningFilter: () => true,
			generate: 'client'
		});
	} catch (e) {
		// ignore, fall through to adjust
	}
	if (state.dev !== value) {
		try {
			state.adjust({ dev: value, runes: false });
		} catch (e) {
			// ignore
		}
	}
	if (state.dev !== value) {
		throw new Error('could not set dev mode to ' + value);
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false when the node has no entry in the ignore map', () => {
		set_dev(true);
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns true if any of multiple sets contains the code', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['foo'])]);
		expect(is_ignored(a, 'foo')).toBe(true);
		expect(is_ignored(b, 'foo')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('always returns a boolean', () => {
		set_dev(true);
		expect(is_ignored({}, 'foo')).toBe(false);
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
		set_dev(false);
		expect(is_ignored(node, 'foo')).toBe(false);
	});
});
