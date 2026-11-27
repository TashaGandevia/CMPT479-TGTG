import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	const s = {
		filename: 'test.svelte',
		dev: value,
		runes: false,
		component_name: 'Test',
		warningFilter: () => true,
		warning: () => true,
		rootDir: undefined
	};
	state.reset(s);
	// some versions set `dev` in adjust rather than reset
	state.adjust(s);
}

describe('is_ignored', () => {
	let node;

	beforeEach(() => {
		set_dev(true);
		state.ignore_map.clear();
		node = { type: 'Test' };
	});

	it('returns true in dev mode when a set for the node contains the code', () => {
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false when the node has no entry', () => {
		expect(is_ignored({ type: 'Other' }, 'code_a')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		state.ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		state.ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false for sets that are empty', () => {
		state.ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between nodes', () => {
		const other = { type: 'Other' };
		state.ignore_map.set(node, [new Set(['code_a'])]);
		state.ignore_map.set(other, [new Set(['code_b'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_b')).toBe(false);
		expect(is_ignored(other, 'code_b')).toBe(true);
		expect(is_ignored(other, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is present', () => {
		state.ignore_map.set(node, [new Set(['code_a'])]);
		set_dev(false);
		// reset may clear the map, so set it again
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns a strict boolean', () => {
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(typeof is_ignored(node, 'code_a')).toBe('boolean');
		expect(typeof is_ignored(node, 'nope')).toBe('boolean');
		expect(typeof is_ignored({}, 'nope')).toBe('boolean');
	});
});
