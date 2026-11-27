import { describe, it, expect } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	const s = {
		dev: value,
		filename: 'test.svelte',
		warning: () => true,
		runes: false,
		name: 'Test',
		rootDir: undefined
	};
	try {
		state.reset(s);
	} catch (e) {
		// ignore
	}
	try {
		state.adjust(s);
	} catch (e) {
		// ignore
	}
}

describe('is_ignored', () => {
	it('returns false when dev is not enabled, even if the code is in the map', () => {
		set_dev(false);
		const node = { type: 'Node' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	describe('with dev enabled', () => {
		it('returns false for a node not in the map', () => {
			set_dev(true);
			expect(state.dev).toBe(true);
			expect(is_ignored({}, 'some_code')).toBe(false);
		});

		it('returns true when the code is in one of the sets', () => {
			set_dev(true);
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'c')).toBe(true);
		});

		it('returns false when the code is not in any set', () => {
			set_dev(true);
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
			expect(is_ignored(node, 'z')).toBe(false);
		});

		it('returns false for an empty list of sets', () => {
			set_dev(true);
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('returns a strict boolean', () => {
			set_dev(true);
			const node = {};
			ignore_map.set(node, [new Set(['a'])]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored({}, 'a')).toBe(false);
		});

		it('distinguishes between different nodes', () => {
			set_dev(true);
			const n1 = {};
			const n2 = {};
			ignore_map.set(n1, [new Set(['a'])]);
			expect(is_ignored(n1, 'a')).toBe(true);
			expect(is_ignored(n2, 'a')).toBe(false);
		});
	});
});
