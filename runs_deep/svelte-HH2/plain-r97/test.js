import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function configure(dev) {
	const s = {
		dev,
		filename: 'test.svelte',
		rootDir: undefined,
		warning_filter: () => true,
		warningFilter: () => true,
		runes: false,
		component_name: 'Test'
	};
	try {
		state.reset(s);
	} catch (e) {
		// ignore
	}
	try {
		state.adjust(s);
	} catch (e) {
		// ignore
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	describe('dev mode enabled', () => {
		beforeEach(() => {
			configure(true);
			ignore_map.clear();
		});

		it('returns true when the node has the code in an ignore set', () => {
			const node = { type: 'Fake' };
			ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		});

		it('returns false when the code is not in any ignore set', () => {
			const node = {};
			ignore_map.set(node, [new Set(['some_code'])]);
			expect(is_ignored(node, 'other_code')).toBe(false);
		});

		it('returns false when the node is not in the map', () => {
			expect(is_ignored({}, 'some_code')).toBe(false);
		});

		it('returns false for an empty ignore list', () => {
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns true if any of several sets has the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
			expect(is_ignored(node, 'c')).toBe(true);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'd')).toBe(false);
		});

		it('distinguishes between different nodes', () => {
			const n1 = {};
			const n2 = {};
			ignore_map.set(n1, [new Set(['x'])]);
			expect(is_ignored(n1, 'x')).toBe(true);
			expect(is_ignored(n2, 'x')).toBe(false);
		});

		it('always returns a boolean', () => {
			const node = {};
			ignore_map.set(node, [new Set(['x'])]);
			expect(typeof is_ignored(node, 'x')).toBe('boolean');
			expect(typeof is_ignored({}, 'x')).toBe('boolean');
		});
	});

	describe('dev mode disabled', () => {
		beforeEach(() => {
			configure(false);
			ignore_map.clear();
		});

		it('returns false even if the node has the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['x'])]);
			expect(is_ignored(node, 'x')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored({}, 'x')).toBe(false);
		});
	});
});
