import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	try {
		state.reset({
			dev: value,
			filename: 'test.svelte',
			source: '',
			warning: () => true,
			warningFilter: () => true
		});
	} catch (e) {
		// fall through to adjust
	}
	if (state.dev !== value) {
		try {
			state.adjust({ dev: value });
		} catch (e) {
			// ignore
		}
	}
	if (state.dev !== value) {
		throw new Error('Unable to set dev state to ' + value);
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	describe('in dev mode', () => {
		beforeEach(() => {
			set_dev(true);
			ignore_map.clear();
		});

		it('returns true when a code set for the node contains the code', () => {
			const node = { type: 'Fake' };
			ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		});

		it('returns false when the code is not in any set', () => {
			const node = {};
			ignore_map.set(node, [new Set(['foo'])]);
			expect(is_ignored(node, 'bar')).toBe(false);
		});

		it('returns false (strict boolean) when the node is not in the map', () => {
			expect(is_ignored({}, 'foo')).toBe(false);
		});

		it('returns false when the node has an empty array of sets', () => {
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'foo')).toBe(false);
		});

		it('returns false when sets are empty', () => {
			const node = {};
			ignore_map.set(node, [new Set()]);
			expect(is_ignored(node, 'foo')).toBe(false);
		});

		it('returns true if any of multiple sets contains the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'd'])]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'd')).toBe(true);
			expect(is_ignored(node, 'z')).toBe(false);
		});

		it('distinguishes between different nodes', () => {
			const a = {};
			const b = {};
			ignore_map.set(a, [new Set(['x'])]);
			ignore_map.set(b, [new Set(['y'])]);
			expect(is_ignored(a, 'x')).toBe(true);
			expect(is_ignored(a, 'y')).toBe(false);
			expect(is_ignored(b, 'y')).toBe(true);
			expect(is_ignored(b, 'x')).toBe(false);
		});

		it('does not match a different node with equal structure', () => {
			const a = { type: 'T' };
			const b = { type: 'T' };
			ignore_map.set(a, [new Set(['x'])]);
			expect(is_ignored(b, 'x')).toBe(false);
		});
	});

	describe('when not in dev mode', () => {
		beforeEach(() => {
			set_dev(false);
			ignore_map.clear();
		});

		it('returns false even if the code is ignored for the node', () => {
			const node = {};
			ignore_map.set(node, [new Set(['foo'])]);
			expect(is_ignored(node, 'foo')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored({}, 'foo')).toBe(false);
		});
	});
});
