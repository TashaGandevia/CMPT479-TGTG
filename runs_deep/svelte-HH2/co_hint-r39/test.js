import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: true, runes: true });
	});

	it('returns false for a node not in the ignore map', () => {
		expect(is_ignored({ type: 'Foo' }, 'some_code')).toBe(false);
	});

	it('returns true when the code is in one of the node ignore sets', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a', 'b'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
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

	it('does not leak ignores between different nodes', () => {
		const n1 = { type: 'A' };
		const n2 = { type: 'B' };
		ignore_map.set(n1, [new Set(['a'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('returns false when not in dev mode, even if code is ignored', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a'])]);
		adjust({ dev: false, runes: true });
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns strict booleans', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(false);
		expect(is_ignored({}, 'a')).toBe(false);
	});
});
