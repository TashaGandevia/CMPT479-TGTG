import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map, dev } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	try {
		state.adjust({ dev: value });
	} catch {
		// ignore
	}
	if (state.dev !== value) {
		try {
			state.reset({
				dev: value,
				filename: 'test.svelte',
				source: '',
				warningFilter: () => true
			});
		} catch {
			// ignore
		}
	}
	if (state.dev !== value) {
		throw new Error('could not set dev state');
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns false when dev is false even if code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns true in dev mode when the code is in an ignore set', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false in dev mode when the code is not in any set', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for a node not present in the ignore map', () => {
		set_dev(true);
		ignore_map.set({}, [new Set(['code_a'])]);
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns true if any of multiple sets contains the code', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'z'])]);
		expect(is_ignored(node, 'z')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'w')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false for an empty set', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['c1'])]);
		ignore_map.set(b, [new Set(['c2'])]);
		expect(is_ignored(a, 'c1')).toBe(true);
		expect(is_ignored(a, 'c2')).toBe(false);
		expect(is_ignored(b, 'c2')).toBe(true);
		expect(is_ignored(b, 'c1')).toBe(false);
	});
});
