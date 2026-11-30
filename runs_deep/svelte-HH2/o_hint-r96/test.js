import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	try {
		state.reset({
			warning_filter: () => true,
			filename: 'test.svelte',
			dev: value,
			runes: false,
			source: ''
		});
	} catch (e) {
		// ignore, fall back to adjust
	}
	if (state.dev !== value) {
		try {
			state.adjust({ dev: value });
		} catch (e) {
			// ignore
		}
	}
	expect(state.dev).toBe(value);
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when node has the code in an ignore set', () => {
		set_dev(true);
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false in dev mode when code is not in any set', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false for unknown nodes', () => {
		set_dev(true);
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false for an empty array of sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('checks across multiple sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false when not in dev mode even if code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['foo'])]);
		expect(is_ignored(a, 'foo')).toBe(true);
		expect(is_ignored(b, 'foo')).toBe(false);
	});

	it('always returns a boolean', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(typeof is_ignored(node, 'foo')).toBe('boolean');
		expect(typeof is_ignored({}, 'foo')).toBe('boolean');
		set_dev(false);
		expect(is_ignored(node, 'foo')).toBe(false);
	});
});
