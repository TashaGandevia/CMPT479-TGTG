import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	const opts = { dev: value, filename: 'test.svelte', warningFilter: undefined, runes: true, name: 'Test' };
	reset(opts);
	adjust(opts);
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching code', () => {
		set_dev(true);
		expect(state.dev).toBe(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false in dev mode when the code is not in the set', () => {
		set_dev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false when the node is not in the map', () => {
		set_dev(true);
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns true when any of the sets in the stack contains the code', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y']), new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is present', () => {
		set_dev(false);
		expect(state.dev).toBe(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(typeof is_ignored(node, 'code_a')).toBe('boolean');
		expect(typeof is_ignored({}, 'code_a')).toBe('boolean');
		set_dev(false);
		expect(typeof is_ignored(node, 'code_a')).toBe('boolean');
	});
});
