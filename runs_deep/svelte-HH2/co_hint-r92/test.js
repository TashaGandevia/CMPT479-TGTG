import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	const compile_state = {
		dev: value,
		filename: '(unknown)',
		rootDir: undefined,
		warningFilter: () => true,
		runes: false
	};
	try {
		state.adjust(compile_state);
	} catch {
		// ignore, fall back to reset below
	}
	if (state.dev !== value) {
		state.reset(compile_state);
	}
	if (state.dev !== value) {
		try {
			state.adjust(compile_state);
		} catch {
			// ignore
		}
	}
	expect(state.dev).toBe(value);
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

		it('returns false for a node that is not in the ignore map', () => {
			expect(is_ignored({ type: 'Unknown' }, 'some_code')).toBe(false);
		});

		it('returns true when the code is in a set registered for the node', () => {
			const node = { type: 'A' };
			ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
			expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		});

		it('returns false when the code is not in any set for the node', () => {
			const node = { type: 'A' };
			ignore_map.set(node, [new Set(['foo'])]);
			expect(is_ignored(node, 'bar')).toBe(false);
		});

		it('returns true when the code is in any one of several sets', () => {
			const node = { type: 'A' };
			ignore_map.set(node, [new Set(['x']), new Set(['y', 'z'])]);
			expect(is_ignored(node, 'z')).toBe(true);
			expect(is_ignored(node, 'x')).toBe(true);
			expect(is_ignored(node, 'w')).toBe(false);
		});

		it('returns false for an empty array of sets', () => {
			const node = { type: 'A' };
			ignore_map.set(node, []);
			expect(is_ignored(node, 'foo')).toBe(false);
		});

		it('returns false for empty sets', () => {
			const node = { type: 'A' };
			ignore_map.set(node, [new Set()]);
			expect(is_ignored(node, 'foo')).toBe(false);
		});

		it('is keyed by node identity', () => {
			const a = { type: 'A' };
			const b = { type: 'A' };
			ignore_map.set(a, [new Set(['foo'])]);
			expect(is_ignored(a, 'foo')).toBe(true);
			expect(is_ignored(b, 'foo')).toBe(false);
		});

		it('always returns a boolean', () => {
			const node = { type: 'A' };
			expect(is_ignored(node, 'foo')).toBe(false);
			ignore_map.set(node, [new Set(['foo'])]);
			expect(is_ignored(node, 'foo')).toBe(true);
		});
	});

	describe('when not in dev mode', () => {
		beforeEach(() => {
			set_dev(false);
			ignore_map.clear();
		});

		it('returns false even if the code is registered for the node', () => {
			const node = { type: 'A' };
			ignore_map.set(node, [new Set(['foo'])]);
			expect(is_ignored(node, 'foo')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored({}, 'foo')).toBe(false);
		});
	});
});
