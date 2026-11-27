import { describe, it, expect, beforeEach } from 'vitest';
import {
	is_ignored,
	ignore_map,
	reset,
	adjust
} from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	const state = {
		dev,
		filename: 'Component.svelte',
		rootDir: undefined,
		runes: false,
		warning_filter: () => true
	};
	reset(state);
	adjust(state);
	ignore_map.clear();
}

describe('is_ignored', () => {
	describe('in dev mode', () => {
		beforeEach(() => {
			setup(true);
		});

		it('returns false when the node is not in the ignore map', () => {
			expect(is_ignored({}, 'some_code')).toBe(false);
		});

		it('returns true when the code is in one of the node ignore sets', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a', 'b'])]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'b')).toBe(true);
		});

		it('returns false when the code is not in any ignore set', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a'])]);
			expect(is_ignored(node, 'c')).toBe(false);
		});

		it('checks all sets in the list', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
			expect(is_ignored(node, 'b')).toBe(true);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'c')).toBe(false);
		});

		it('returns false for an empty list of sets', () => {
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('distinguishes between different nodes', () => {
			const node1 = {};
			const node2 = {};
			ignore_map.set(node1, [new Set(['a'])]);
			expect(is_ignored(node1, 'a')).toBe(true);
			expect(is_ignored(node2, 'a')).toBe(false);
		});

		it('always returns a boolean', () => {
			const node = {};
			expect(is_ignored(node, 'a')).toBe(false);
			ignore_map.set(node, [new Set(['a'])]);
			expect(is_ignored(node, 'a')).toBe(true);
		});
	});

	describe('when not in dev mode', () => {
		beforeEach(() => {
			setup(false);
		});

		it('returns false even if the code is registered for the node', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a'])]);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored({}, 'a')).toBe(false);
		});
	});
});
