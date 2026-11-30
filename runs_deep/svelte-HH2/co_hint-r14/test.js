import { describe, it, expect } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	try {
		state.reset({
			warning: () => true,
			warning_filter: () => true,
			filename: 'test.svelte',
			dev: value
		});
	} catch {
		// ignore; fall back to adjust below
	}
	if (state.dev !== value) {
		state.adjust({ dev: value });
	}
	// make sure the map is clean regardless of what reset did
	ignore_map.clear();
}

describe('is_ignored', () => {
	it('returns false when the node is not in the ignore map (dev mode)', () => {
		set_dev(true);
		expect(state.dev).toBe(true);
		expect(is_ignored({ type: 'Fake' }, 'some_code')).toBe(false);
	});

	it('returns true when node has a matching code in dev mode', () => {
		set_dev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a', 'code_b'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_b')).toBe(true);
	});

	it('returns false when node is in the map but code does not match', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'other_code')).toBe(false);
	});

	it('checks across multiple sets in the array', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty array of ignore sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns false for an empty set', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['a'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		set_dev(false);
		expect(state.dev).toBe(false);
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns a strict boolean', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(false);
		expect(is_ignored({}, 'a')).toBe(false);
	});
});
