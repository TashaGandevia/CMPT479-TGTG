import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({ dev, filename: 'test.svelte', warning: () => true });
	ignore_map.clear();
}

describe('is_ignored', () => {
	describe('in dev mode', () => {
		beforeEach(() => {
			setup(true);
		});

		it('returns false for a node not in the ignore map', () => {
			expect(is_ignored({ type: 'Unknown' }, 'some_code')).toBe(false);
		});

		it('returns true when the code is in one of the ignore sets', () => {
			const node = { type: 'Node' };
			ignore_map.set(node, [new Set(['a', 'b'])]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'b')).toBe(true);
		});

		it('returns false when the code is not in any ignore set', () => {
			const node = { type: 'Node' };
			ignore_map.set(node, [new Set(['a'])]);
			expect(is_ignored(node, 'c')).toBe(false);
		});

		it('checks across multiple sets', () => {
			const node = { type: 'Node' };
			ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
			expect(is_ignored(node, 'b')).toBe(true);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'z')).toBe(false);
		});

		it('returns false for an empty list of sets', () => {
			const node = { type: 'Node' };
			ignore_map.set(node, []);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('returns false for an empty set', () => {
			const node = { type: 'Node' };
			ignore_map.set(node, [new Set()]);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('distinguishes between different nodes', () => {
			const n1 = { type: 'A' };
			const n2 = { type: 'B' };
			ignore_map.set(n1, [new Set(['a'])]);
			expect(is_ignored(n1, 'a')).toBe(true);
			expect(is_ignored(n2, 'a')).toBe(false);
		});

		it('always returns a boolean', () => {
			const node = { type: 'Node' };
			expect(is_ignored(node, 'a')).toBe(false);
			ignore_map.set(node, [new Set(['a'])]);
			expect(is_ignored(node, 'a')).toBe(true);
		});
	});

	describe('not in dev mode', () => {
		beforeEach(() => {
			setup(false);
		});

		it('returns false even if the code is ignored for the node', () => {
			const node = { type: 'Node' };
			ignore_map.set(node, [new Set(['a'])]);
			expect(is_ignored(node, 'a')).toBe(false);
		});
	});
});
