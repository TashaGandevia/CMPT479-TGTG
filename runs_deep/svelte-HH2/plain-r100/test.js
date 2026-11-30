import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: true, runes: true });
	});

	it('returns true when the node has a matching ignore code in dev mode', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for a node not in the map', () => {
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns false for an empty ignore list', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('checks across multiple sets', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b', 'code_c'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_c')).toBe(true);
		expect(is_ignored(node, 'code_d')).toBe(false);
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

	it('returns false when not in dev mode, even with a matching code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		adjust({ dev: false, runes: true });
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(typeof is_ignored(node, 'code_a')).toBe('boolean');
		expect(typeof is_ignored({}, 'code_a')).toBe('boolean');
	});
});
