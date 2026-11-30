import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		dev,
		source: '',
		filename: 'test.svelte',
		warning: () => true,
		warningFilter: () => true,
		warning_filter: () => true,
		runes: false
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('returns false for a node that is not in the ignore map', () => {
		const node = { type: 'Fragment' };
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns true when the code is in one of the ignore sets for the node', () => {
		const node = { type: 'Element' };
		ignore_map.set(node, [new Set(['code_a', 'code_b'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_b')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = { type: 'Element' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_z')).toBe(false);
	});

	it('checks across multiple sets in the stack', () => {
		const node = { type: 'Element' };
		ignore_map.set(node, [new Set(['one']), new Set(['two']), new Set(['three'])]);
		expect(is_ignored(node, 'one')).toBe(true);
		expect(is_ignored(node, 'three')).toBe(true);
		expect(is_ignored(node, 'four')).toBe(false);
	});

	it('returns false for an empty array of sets', () => {
		const node = { type: 'Element' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false for sets that are empty', () => {
		const node = { type: 'Element' };
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('is node specific', () => {
		const a = { type: 'Element' };
		const b = { type: 'Element' };
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = { type: 'Element' };
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when not in dev mode, even if the code is in the ignore map', () => {
		setup(false);
		const node = { type: 'Element' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
