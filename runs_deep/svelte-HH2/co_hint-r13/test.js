import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: true, runes: true });
	});

	it('returns true when node has a matching ignored code in dev mode', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a', 'code_b'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_b')).toBe(true);
	});

	it('returns false when code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'other')).toBe(false);
	});

	it('returns false for unknown node', () => {
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('checks across multiple sets', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('returns false for empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['a'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('always returns a boolean', () => {
		expect(is_ignored({}, 'a')).toBe(false);
		expect(typeof is_ignored(undefined, 'a')).toBe('boolean');
	});

	it('returns false when dev is false even if code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		adjust({ dev: false, runes: true });
		expect(is_ignored(node, 'a')).toBe(false);
		adjust({ dev: true, runes: true });
		expect(is_ignored(node, 'a')).toBe(true);
	});
});
