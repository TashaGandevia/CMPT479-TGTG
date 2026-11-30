import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function make_state(dev) {
	return {
		dev,
		filename: 'test.svelte',
		source: '',
		warning: () => true,
		runes: false
	};
}

describe('is_ignored', () => {
	beforeEach(() => {
		reset(make_state(true));
		ignore_map.clear();
	});

	it('returns true when the node has a matching ignored code in dev mode', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for a node not present in the ignore map', () => {
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('checks all sets in the list for the node', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode, even with a matching code', () => {
		reset(make_state(false));
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
