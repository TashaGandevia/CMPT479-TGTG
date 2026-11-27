import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: true, runes: false });
	});

	it('returns true in dev mode when the code is in an ignore set of the node', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b'])]);
		expect(is_ignored(node, 'code_c')).toBe(false);
	});

	it('returns true if any one of multiple sets has the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a']), new Set(), new Set(['code_b'])]);
		expect(is_ignored(node, 'code_b')).toBe(true);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns false for a node with an empty list of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		adjust({ dev: false, runes: false });
		expect(is_ignored(node, 'code_a')).toBe(false);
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
		ignore_map.set(node, [new Set(['x'])]);
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
		expect(typeof is_ignored(node, 'y')).toBe('boolean');
		expect(typeof is_ignored({}, 'x')).toBe('boolean');
		adjust({ dev: false, runes: false });
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
