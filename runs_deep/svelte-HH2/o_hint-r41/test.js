import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		warning: () => true,
		filename: 'Component.svelte',
		dev,
		runes: true,
		rootDir: undefined
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	let node;

	beforeEach(() => {
		node = { type: 'Fragment' };
	});

	it('returns true in dev mode when the code is in one of the ignore sets', () => {
		setup(true);
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when dev is false even if the code is ignored', () => {
		setup(false);
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		setup(true);
		expect(is_ignored({ type: 'Other' }, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		setup(true);
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b'])]);
		expect(is_ignored(node, 'code_c')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		setup(true);
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b', 'code_c'])]);
		expect(is_ignored(node, 'code_c')).toBe(true);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false for an empty list of sets', () => {
		setup(true);
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false for an empty set', () => {
		setup(true);
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		setup(true);
		const other = { type: 'Other' };
		ignore_map.set(node, [new Set(['code_a'])]);
		ignore_map.set(other, [new Set(['code_b'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_b')).toBe(false);
		expect(is_ignored(other, 'code_b')).toBe(true);
		expect(is_ignored(other, 'code_a')).toBe(false);
	});

	it('is case sensitive on codes', () => {
		setup(true);
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'CODE_A')).toBe(false);
	});
});
