import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: true, runes: false });
	});

	it('returns false when node has no entry in ignore_map', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when code is in one of the ignore sets in dev mode', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a', 'b'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
	});

	it('returns false when code is not in any ignore set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('checks across multiple sets', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
	});

	it('returns false for an empty list of sets', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('only applies to the given node', () => {
		const n1 = { type: 'A' };
		const n2 = { type: 'B' };
		ignore_map.set(n1, [new Set(['a'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('returns false when not in dev mode even if ignored', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a'])]);
		adjust({ dev: false, runes: false });
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'a')).toBe(false);
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
	});
});
