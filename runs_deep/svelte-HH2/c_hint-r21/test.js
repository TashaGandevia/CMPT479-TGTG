import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	const s = {
		dev,
		filename: 'Component.svelte',
		rootDir: undefined,
		warningFilter: () => true,
		runes: false
	};
	state.reset(s);
	state.adjust(s);
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('returns false for a node not present in the ignore map', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when the code is in one of the ignore sets for the node', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a', 'b'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('checks across multiple sets', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['a'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'a')).toBe(false);
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		setup(false);
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(false);
	});
});
