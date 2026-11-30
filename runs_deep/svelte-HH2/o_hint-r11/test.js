import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	try {
		state.adjust({ dev: value });
	} catch (e) {
		// ignore, try reset below
	}
	if (state.dev !== value) {
		try {
			state.reset({ dev: value, filename: 'test.svelte', warning_filter: () => true });
			state.adjust({ dev: value });
		} catch (e) {
			// ignore
		}
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	describe('when dev is true', () => {
		beforeEach(() => {
			set_dev(true);
		});

		it('has dev enabled for the test setup', () => {
			expect(state.dev).toBe(true);
		});

		it('returns false for a node with no entry in the ignore map', () => {
			const node = { type: 'Fake' };
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns true when the code is in the node ignore set', () => {
			const node = { type: 'Fake' };
			ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		});

		it('returns false when the code is not in any ignore set', () => {
			const node = { type: 'Fake' };
			ignore_map.set(node, [new Set(['foo'])]);
			expect(is_ignored(node, 'bar')).toBe(false);
		});

		it('returns true if any of several sets contains the code', () => {
			const node = { type: 'Fake' };
			ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'd'])]);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'd')).toBe(true);
			expect(is_ignored(node, 'z')).toBe(false);
		});

		it('returns false for an empty array of sets', () => {
			const node = { type: 'Fake' };
			ignore_map.set(node, []);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('returns false for an array of empty sets', () => {
			const node = { type: 'Fake' };
			ignore_map.set(node, [new Set(), new Set()]);
			expect(is_ignored(node, 'a')).toBe(false);
		});

		it('distinguishes between nodes', () => {
			const a = { type: 'A' };
			const b = { type: 'B' };
			ignore_map.set(a, [new Set(['x'])]);
			expect(is_ignored(a, 'x')).toBe(true);
			expect(is_ignored(b, 'x')).toBe(false);
		});

		it('returns false for a structurally equal but different node object', () => {
			const a = { type: 'A' };
			ignore_map.set(a, [new Set(['x'])]);
			expect(is_ignored({ type: 'A' }, 'x')).toBe(false);
		});

		it('returns a strict boolean', () => {
			const node = { type: 'Fake' };
			expect(is_ignored(node, 'x')).toBe(false);
			ignore_map.set(node, [new Set(['x'])]);
			expect(is_ignored(node, 'x')).toBe(true);
		});
	});

	describe('when dev is false', () => {
		beforeEach(() => {
			set_dev(false);
		});

		it('has dev disabled for the test setup', () => {
			expect(state.dev).toBeFalsy();
		});

		it('returns false even if the code is in the ignore set', () => {
			const node = { type: 'Fake' };
			ignore_map.set(node, [new Set(['x'])]);
			expect(is_ignored(node, 'x')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored({}, 'x')).toBe(false);
		});
	});
});
