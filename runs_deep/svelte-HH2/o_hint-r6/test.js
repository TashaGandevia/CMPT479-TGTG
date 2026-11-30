import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	const state = {
		dev,
		filename: 'Test.svelte',
		rootDir: undefined,
		runes: true,
		warningFilter: () => true
	};
	reset(state);
	adjust(state);
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		setup(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false in dev mode when the code is not ignored', () => {
		setup(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		setup(true);
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		setup(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns true if any of the sets contains the code', () => {
		setup(true);
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		setup(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		setup(true);
		const node = {};
		expect(is_ignored(node, 'a')).toBe(false);
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
	});

	it('distinguishes between different nodes', () => {
		setup(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});
});
