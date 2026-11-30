import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	adjust({ dev: value, filename: 'test.svelte', runes: false });
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	it('returns false when the node has no entry in the ignore map', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when the code is in one of the ignore sets (dev mode)', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a', 'b'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('checks across multiple sets in the stack', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('returns false for an empty ignore list', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('does not leak ignores between different nodes', () => {
		const a = { type: 'A' };
		const b = { type: 'B' };
		ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a'])]);
		set_dev(false);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
		expect(is_ignored({}, 'a')).toBe(false);
		set_dev(false);
		expect(is_ignored(node, 'a')).toBe(false);
	});
});
