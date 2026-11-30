import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: true, runes: false });
	});

	it('returns false when node has no entry in the ignore map', () => {
		expect(is_ignored({ type: 'Foo' }, 'some_code')).toBe(false);
	});

	it('returns true when a set for the node contains the code (dev mode)', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a', 'b'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
	});

	it('returns false when no set contains the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('checks across multiple sets', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty array of sets', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('does not leak between nodes', () => {
		const a = { type: 'A' };
		const b = { type: 'B' };
		ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('returns false when not in dev mode, even if code is ignored', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a'])]);
		adjust({ dev: false, runes: false });
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = { type: 'Foo' };
		expect(is_ignored(node, 'a')).toBe(false);
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
	});
});
