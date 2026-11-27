import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	const state = {
		dev: value,
		runes: false,
		component_name: 'Test',
		filename: 'test.svelte',
		rootDir: undefined,
		warning_filter: () => true
	};
	reset(state);
	try {
		adjust(state);
	} catch {
		// ignore: some versions may not need or support adjust with this state
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	describe('when dev is true', () => {
		beforeEach(() => {
			set_dev(true);
		});

		it('returns false for a node not in the ignore map', () => {
			const node = { type: 'Fragment' };
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns true when the code is in the node ignore set', () => {
			const node = { type: 'Fragment' };
			ignore_map.set(node, [new Set(['code_a', 'code_b'])]);
			expect(is_ignored(node, 'code_a')).toBe(true);
			expect(is_ignored(node, 'code_b')).toBe(true);
		});

		it('returns false when the code is not in the ignore set', () => {
			const node = { type: 'Fragment' };
			ignore_map.set(node, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_z')).toBe(false);
		});

		it('returns true when any of several sets contains the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c'])]);
			expect(is_ignored(node, 'c')).toBe(true);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'd')).toBe(false);
		});

		it('returns false for an empty array of sets', () => {
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('returns false for empty sets', () => {
			const node = {};
			ignore_map.set(node, [new Set()]);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('is keyed by node identity', () => {
			const a = { type: 'X' };
			const b = { type: 'X' };
			ignore_map.set(a, [new Set(['code'])]);
			expect(is_ignored(a, 'code')).toBe(true);
			expect(is_ignored(b, 'code')).toBe(false);
		});

		it('always returns a boolean', () => {
			const node = {};
			expect(is_ignored(node, 'x')).toBe(false);
			ignore_map.set(node, [new Set(['x'])]);
			expect(is_ignored(node, 'x')).toBe(true);
		});
	});

	describe('when dev is false', () => {
		beforeEach(() => {
			set_dev(false);
		});

		it('returns false even when the code is in the ignore map', () => {
			const node = {};
			ignore_map.set(node, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_a')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored({}, 'code_a')).toBe(false);
		});
	});
});
