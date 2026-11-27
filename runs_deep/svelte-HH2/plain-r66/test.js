import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	afterEach(() => {
		ignore_map.clear();
		adjust({ dev: false, runes: false });
	});

	describe('when dev is true', () => {
		beforeEach(() => {
			adjust({ dev: true, runes: false });
		});

		it('returns true when the node has a set containing the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_a')).toBe(true);
		});

		it('returns false when the node is not in the map', () => {
			expect(is_ignored({}, 'code_a')).toBe(false);
		});

		it('returns false when the code is not in any set', () => {
			const node = {};
			ignore_map.set(node, [new Set(['code_b'])]);
			expect(is_ignored(node, 'code_a')).toBe(false);
		});

		it('returns false for an empty list of sets', () => {
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'code_a')).toBe(false);
		});

		it('returns true if any one of multiple sets contains the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a'])]);
			expect(is_ignored(node, 'code_a')).toBe(true);
			expect(is_ignored(node, 'y')).toBe(true);
			expect(is_ignored(node, 'x')).toBe(true);
			expect(is_ignored(node, 'z')).toBe(false);
		});

		it('distinguishes between different nodes', () => {
			const a = {};
			const b = {};
			ignore_map.set(a, [new Set(['code_a'])]);
			expect(is_ignored(a, 'code_a')).toBe(true);
			expect(is_ignored(b, 'code_a')).toBe(false);
		});

		it('always returns a boolean', () => {
			expect(is_ignored({}, 'nope')).toBe(false);
			const node = {};
			ignore_map.set(node, [new Set(['c'])]);
			expect(is_ignored(node, 'c')).toBe(true);
		});
	});

	describe('when dev is false', () => {
		beforeEach(() => {
			adjust({ dev: false, runes: false });
		});

		it('returns false even if the code is registered for the node', () => {
			const node = {};
			ignore_map.set(node, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_a')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored({}, 'code_a')).toBe(false);
		});
	});
});
