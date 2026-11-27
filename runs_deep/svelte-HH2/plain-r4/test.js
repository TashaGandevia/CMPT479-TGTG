import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	try {
		state.adjust({ dev: value });
	} catch {
		// ignore, try reset below
	}
	if (state.dev !== value) {
		try {
			state.reset({ filename: 'test.svelte', dev: value });
		} catch {
			// ignore
		}
	}
	if (state.dev !== value) {
		throw new Error('Unable to set dev flag for test');
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	describe('with dev enabled', () => {
		beforeEach(() => {
			set_dev(true);
			ignore_map.clear();
		});

		it('returns true when the node has a set containing the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		});

		it('returns false when the node has no entry', () => {
			expect(is_ignored({}, 'some_code')).toBe(false);
		});

		it('returns false when the code is not in any set', () => {
			const node = {};
			ignore_map.set(node, [new Set(['other_code'])]);
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns false for an empty list of sets', () => {
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns true if any of several sets contains the code', () => {
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'd'])]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'd')).toBe(true);
			expect(is_ignored(node, 'z')).toBe(false);
		});

		it('distinguishes between different nodes', () => {
			const a = {};
			const b = {};
			ignore_map.set(a, [new Set(['code'])]);
			expect(is_ignored(a, 'code')).toBe(true);
			expect(is_ignored(b, 'code')).toBe(false);
		});

		it('handles empty sets', () => {
			const node = {};
			ignore_map.set(node, [new Set()]);
			expect(is_ignored(node, 'code')).toBe(false);
		});
	});

	describe('with dev disabled', () => {
		beforeEach(() => {
			set_dev(false);
			ignore_map.clear();
		});

		it('returns false even if the code is registered for the node', () => {
			const node = {};
			ignore_map.set(node, [new Set(['code'])]);
			expect(is_ignored(node, 'code')).toBe(false);
		});

		it('returns false when there is no entry', () => {
			expect(is_ignored({}, 'code')).toBe(false);
		});
	});
});
