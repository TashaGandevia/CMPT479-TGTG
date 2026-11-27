import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	adjust({
		dev: value,
		runes: false,
		filename: 'test.svelte',
		rootDir: undefined,
		component_name: 'Test'
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({ type: 'Unknown' }, 'some_code')).toBe(false);
	});

	it('returns true when the node has a set containing the code (dev mode)', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the node has sets but none contain the code', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b'])]);
		expect(is_ignored(node, 'code_c')).toBe(false);
	});

	it('returns true when any of several sets contains the code', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b', 'code_c'])]);
		expect(is_ignored(node, 'code_c')).toBe(true);
	});

	it('returns false for an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false when the node has an empty set', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		set_dev(false);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
