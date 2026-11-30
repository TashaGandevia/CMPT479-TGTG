import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	afterEach(() => {
		adjust({ dev: false, runes: false });
		ignore_map.clear();
	});

	describe('when dev is false', () => {
		beforeEach(() => {
			adjust({ dev: false, runes: false });
		});

		it('returns false even if the code is registered for the node', () => {
			const node = { type: 'Fragment' };
			ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
		});

		it('returns false for an unknown node', () => {
			expect(is_ignored({}, 'some_code')).toBe(false);
		});
	});

	describe('when dev is true', () => {
		beforeEach(() => {
			adjust({ dev: true, runes: false });
		});

		it('returns true when the code is in the node ignore set', () => {
			const node = {};
			ignore_map.set(node, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_a')).toBe(true);
		});

		it('returns false when the code is not in the node ignore set', () => {
			const node = {};
			ignore_map.set(node, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_b')).toBe(false);
		});

		it('returns false when the node is not in the map', () => {
			ignore_map.set({}, [new Set(['code_a'])]);
			expect(is_ignored({}, 'code_a')).toBe(false);
		});

		it('returns false when the node has an empty list of ignore sets', () => {
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'code_a')).toBe(false);
		});

		it('returns false when the ignore set is empty', () => {
			const node = {};
			ignore_map.set(node, [new Set()]);
			expect(is_ignored(node, 'code_a')).toBe(false);
		});

		it('returns true if any of several sets contains the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['x']), new Set(['y']), new Set(['code_a', 'z'])]);
			expect(is_ignored(node, 'code_a')).toBe(true);
			expect(is_ignored(node, 'y')).toBe(true);
			expect(is_ignored(node, 'x')).toBe(true);
			expect(is_ignored(node, 'nope')).toBe(false);
		});

		it('distinguishes between different nodes', () => {
			const a = {};
			const b = {};
			ignore_map.set(a, [new Set(['code_a'])]);
			ignore_map.set(b, [new Set(['code_b'])]);
			expect(is_ignored(a, 'code_a')).toBe(true);
			expect(is_ignored(a, 'code_b')).toBe(false);
			expect(is_ignored(b, 'code_b')).toBe(true);
			expect(is_ignored(b, 'code_a')).toBe(false);
		});

		it('always returns a strict boolean', () => {
			const node = {};
			ignore_map.set(node, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_a')).toBe(true);
			expect(is_ignored(node, 'other')).toBe(false);
			expect(is_ignored({}, 'code_a')).toBe(false);
		});
	});

	it('reflects changes in dev mode', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);

		adjust({ dev: true, runes: false });
		expect(is_ignored(node, 'code_a')).toBe(true);

		adjust({ dev: false, runes: false });
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
