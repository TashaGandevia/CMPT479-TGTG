import { describe, it, expect } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	try {
		state.reset({
			source: '',
			filename: 'test.svelte',
			dev: value,
			warning: () => true
		});
	} catch (e) {
		// ignore, try adjust below
	}
	if (state.dev !== value) {
		try {
			state.adjust({ dev: value, runes: false, warning: () => true });
		} catch (e) {
			// ignore
		}
	}
	// sanity check that the live binding has the desired value
	expect(!!state.dev).toBe(value);
}

describe('is_ignored', () => {
	it('returns true in dev mode when the node has a set containing the code', () => {
		set_dev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		ignore_map.delete(node);
	});

	it('returns false in dev mode when the code is not in any set', () => {
		set_dev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['some_other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
		ignore_map.delete(node);
	});

	it('returns false for a node not present in the ignore map', () => {
		set_dev(true);
		expect(is_ignored({ type: 'Unknown' }, 'any_code')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'any_code')).toBe(false);
		ignore_map.delete(node);
	});

	it('returns true if any one of multiple sets contains the code', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
		ignore_map.delete(node);
	});

	it('returns false when not in dev mode, even if the code is present', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
		ignore_map.delete(node);
	});

	it('always returns a boolean', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
		expect(typeof is_ignored(node, 'y')).toBe('boolean');
		expect(typeof is_ignored({}, 'x')).toBe('boolean');
		ignore_map.delete(node);
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
		ignore_map.delete(a);
	});
});
