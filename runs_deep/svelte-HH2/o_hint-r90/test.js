import { describe, it, expect } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	const s = {
		filename: 'test.svelte',
		rootDir: undefined,
		dev: value,
		runes: false,
		warning: () => true,
		warning_filter: () => true,
		warningFilter: () => true,
		component_name: 'Test',
		generate: 'client'
	};
	try {
		state.reset(s);
	} catch {
		// ignore
	}
	if (!!state.dev !== value) {
		try {
			state.adjust(s);
		} catch {
			// ignore
		}
	}
	ignore_map.clear();
}

describe('is_ignored', () => {
	describe('with dev enabled', () => {
		it('returns true when the node has a matching code', () => {
			setDev(true);
			expect(state.dev).toBeTruthy();
			const node = { type: 'Node' };
			ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		});

		it('returns false when the node has no matching code', () => {
			setDev(true);
			const node = {};
			ignore_map.set(node, [new Set(['some_code'])]);
			expect(is_ignored(node, 'other_code')).toBe(false);
		});

		it('returns false for a node not in the map', () => {
			setDev(true);
			expect(is_ignored({}, 'some_code')).toBe(false);
		});

		it('returns false when node is undefined', () => {
			setDev(true);
			expect(is_ignored(undefined, 'some_code')).toBe(false);
		});

		it('returns false for an empty list of ignore sets', () => {
			setDev(true);
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns true if any of several sets contains the code', () => {
			setDev(true);
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'd'])]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'b')).toBe(true);
			expect(is_ignored(node, 'd')).toBe(true);
			expect(is_ignored(node, 'e')).toBe(false);
		});

		it('distinguishes between different nodes', () => {
			setDev(true);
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
			setDev(true);
			const node = {};
			ignore_map.set(node, [new Set(['x'])]);
			expect(typeof is_ignored(node, 'x')).toBe('boolean');
			expect(typeof is_ignored(node, 'y')).toBe('boolean');
		});
	});

	describe('with dev disabled', () => {
		it('returns falsy even when the code is registered', () => {
			setDev(false);
			expect(state.dev).toBeFalsy();
			const node = {};
			ignore_map.set(node, [new Set(['x'])]);
			expect(is_ignored(node, 'x')).toBeFalsy();
		});

		it('returns falsy for unknown nodes', () => {
			setDev(false);
			expect(is_ignored({}, 'x')).toBeFalsy();
		});
	});
});
