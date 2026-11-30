import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored } = state;

function set_dev(value) {
	try {
		state.reset({
			filename: 'test.svelte',
			warning_filter: () => true,
			warningFilter: () => true,
			dev: value
		});
	} catch {
		// ignore, fall through to adjust
	}
	try {
		state.adjust({ dev: value, runes: false, component_name: 'Test' });
	} catch {
		// ignore
	}
}

describe('is_ignored', () => {
	let node;

	beforeEach(() => {
		node = { type: 'Fragment' };
	});

	describe('when dev is true', () => {
		beforeEach(() => {
			set_dev(true);
		});

		it('returns true when a set for the node contains the code', () => {
			state.ignore_map.set(node, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_a')).toBe(true);
		});

		it('returns false when the code is not in any set', () => {
			state.ignore_map.set(node, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_b')).toBe(false);
		});

		it('returns false for a node that is not in the map', () => {
			expect(is_ignored({}, 'code_a')).toBe(false);
		});

		it('returns false when the node has an empty list', () => {
			state.ignore_map.set(node, []);
			expect(is_ignored(node, 'code_a')).toBe(false);
		});

		it('returns false when the node has only empty sets', () => {
			state.ignore_map.set(node, [new Set()]);
			expect(is_ignored(node, 'code_a')).toBe(false);
		});

		it('returns true if any of several sets contains the code', () => {
			state.ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a']), new Set(['z'])]);
			expect(is_ignored(node, 'code_a')).toBe(true);
			expect(is_ignored(node, 'y')).toBe(true);
			expect(is_ignored(node, 'nope')).toBe(false);
		});

		it('distinguishes between different nodes', () => {
			const other = { type: 'Other' };
			state.ignore_map.set(node, [new Set(['code_a'])]);
			state.ignore_map.set(other, [new Set(['code_b'])]);
			expect(is_ignored(node, 'code_a')).toBe(true);
			expect(is_ignored(node, 'code_b')).toBe(false);
			expect(is_ignored(other, 'code_b')).toBe(true);
			expect(is_ignored(other, 'code_a')).toBe(false);
		});
	});

	describe('when dev is false', () => {
		beforeEach(() => {
			set_dev(false);
		});

		it('returns a falsy value even if the code is registered', () => {
			state.ignore_map.set(node, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_a')).toBeFalsy();
		});

		it('returns a falsy value for unknown nodes', () => {
			expect(is_ignored({}, 'code_a')).toBeFalsy();
		});
	});
});
