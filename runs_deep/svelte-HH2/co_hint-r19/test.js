import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, reset, ignore_map } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		warning: () => true,
		warningFilter: () => true,
		filename: 'Test.svelte',
		source: '',
		dev
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	describe('in dev mode', () => {
		beforeEach(() => setup(true));

		it('returns false when node is not in the ignore map', () => {
			expect(is_ignored({ type: 'Foo' }, 'some_code')).toBe(false);
		});

		it('returns true when code is in a set for the node', () => {
			const node = { type: 'Foo' };
			ignore_map.set(node, [new Set(['some_code'])]);
			expect(is_ignored(node, 'some_code')).toBe(true);
		});

		it('returns false when code is not in any set', () => {
			const node = { type: 'Foo' };
			ignore_map.set(node, [new Set(['other_code'])]);
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns true if any of multiple sets contains the code', () => {
			const node = { type: 'Foo' };
			ignore_map.set(node, [new Set(['a']), new Set(['b', 'some_code'])]);
			expect(is_ignored(node, 'some_code')).toBe(true);
		});

		it('returns false for an empty array of sets', () => {
			const node = { type: 'Foo' };
			ignore_map.set(node, []);
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns false for empty sets', () => {
			const node = { type: 'Foo' };
			ignore_map.set(node, [new Set()]);
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('is specific to the node identity', () => {
			const a = { type: 'Foo' };
			const b = { type: 'Foo' };
			ignore_map.set(a, [new Set(['some_code'])]);
			expect(is_ignored(a, 'some_code')).toBe(true);
			expect(is_ignored(b, 'some_code')).toBe(false);
		});

		it('returns a strict boolean', () => {
			const node = {};
			ignore_map.set(node, [new Set(['x'])]);
			expect(is_ignored(node, 'x')).toBe(true);
			expect(is_ignored(node, 'y')).toBe(false);
			expect(is_ignored({}, 'y')).toBe(false);
		});
	});

	describe('when not in dev mode', () => {
		beforeEach(() => setup(false));

		it('returns false even if the code is in the ignore map', () => {
			const node = { type: 'Foo' };
			ignore_map.set(node, [new Set(['some_code'])]);
			expect(is_ignored(node, 'some_code')).toBe(false);
		});

		it('returns false for unknown nodes', () => {
			expect(is_ignored({}, 'some_code')).toBe(false);
		});
	});
});
