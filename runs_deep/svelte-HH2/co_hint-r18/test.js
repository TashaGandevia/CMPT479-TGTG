import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	adjust({ dev: value, runes: false, rootDir: undefined });
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	afterEach(() => {
		ignore_map.clear();
		set_dev(false);
	});

	it('returns false when node has no entry in ignore_map', () => {
		expect(is_ignored({ type: 'Foo' }, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns true when the code is in one of the ignore sets', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a', 'code_b'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_b')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_c')).toBe(false);
	});

	it('checks all sets in the array', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b'])]);
		expect(is_ignored(node, 'code_b')).toBe(true);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_z')).toBe(false);
	});

	it('returns false for an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('does not leak between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('returns false when dev is false even if code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns strict booleans', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'code_a')).toBe(false);
		set_dev(false);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
