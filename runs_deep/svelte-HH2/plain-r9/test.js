import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map, adjust, reset } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	try {
		adjust({ dev: value, runes: false, component_name: 'Test' });
	} catch (e) {
		// ignore
	}
	if (state.dev !== value) {
		try {
			reset({ dev: value, filename: 'test.svelte', warning_filter: () => true });
		} catch (e) {
			// ignore
		}
	}
	if (state.dev !== value) {
		try {
			adjust({ dev: value });
		} catch (e) {
			// ignore
		}
	}
	expect(!!state.dev).toBe(value);
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns false when dev is false even if the code is ignored', () => {
		set_dev(false);
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	describe('in dev mode', () => {
		beforeEach(() => {
			set_dev(true);
		});

		it('returns true when the node has a matching ignored code', () => {
			const node = { type: 'Element' };
			ignore_map.set(node, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_a')).toBe(true);
		});

		it('returns false when the code is not in the ignore set', () => {
			const node = { type: 'Element' };
			ignore_map.set(node, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_b')).toBe(false);
		});

		it('returns false when the node is not in the map', () => {
			const node = { type: 'Element' };
			const other = { type: 'Element' };
			ignore_map.set(other, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_a')).toBe(false);
		});

		it('returns true if any of the sets contains the code', () => {
			const node = { type: 'Element' };
			ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a'])]);
			expect(is_ignored(node, 'code_a')).toBe(true);
			expect(is_ignored(node, 'y')).toBe(true);
			expect(is_ignored(node, 'x')).toBe(true);
		});

		it('returns false for an empty list of sets', () => {
			const node = {};
			ignore_map.set(node, []);
			expect(is_ignored(node, 'code_a')).toBe(false);
		});

		it('returns false for empty sets', () => {
			const node = {};
			ignore_map.set(node, [new Set()]);
			expect(is_ignored(node, 'code_a')).toBe(false);
		});

		it('always returns a boolean', () => {
			const node = {};
			expect(is_ignored(node, 'code_a')).toBe(false);
			ignore_map.set(node, [new Set(['code_a'])]);
			expect(is_ignored(node, 'code_a')).toBe(true);
		});

		it('distinguishes nodes by identity', () => {
			const a = { type: 'Text' };
			const b = { type: 'Text' };
			ignore_map.set(a, [new Set(['code_a'])]);
			expect(is_ignored(a, 'code_a')).toBe(true);
			expect(is_ignored(b, 'code_a')).toBe(false);
		});
	});
});
