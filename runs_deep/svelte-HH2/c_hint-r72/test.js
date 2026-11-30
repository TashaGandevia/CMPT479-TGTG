import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	state.reset({ filename: 'test.svelte', warningFilter: () => true, dev: value });
	state.adjust({ dev: value, runes: false, filename: 'test.svelte' });
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		set_dev(true);
		expect(state.dev).toBe(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a', 'code_b'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_b')).toBe(true);
	});

	it('returns false in dev mode when the code is not in the set', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'other')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		set_dev(true);
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns false for an empty list of code sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('checks any of the sets in the list', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y'])]);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		set_dev(false);
		expect(state.dev).toBe(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		expect(typeof is_ignored(node, 'a')).toBe('boolean');
		expect(typeof is_ignored({}, 'a')).toBe('boolean');
	});
});
