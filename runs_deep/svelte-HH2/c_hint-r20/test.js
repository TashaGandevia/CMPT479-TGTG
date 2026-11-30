import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function configure(dev) {
	const opts = {
		source: '',
		filename: 'test.svelte',
		warning_filter: () => true,
		dev,
		runes: false,
		rootDir: undefined
	};
	state.reset(opts);
	if (typeof state.adjust === 'function') {
		try {
			state.adjust(opts);
		} catch {
			// ignore
		}
	}
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		configure(true);
	});

	it('returns true when node has a matching ignore code in dev mode', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a', 'code_b'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_b')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'other')).toBe(false);
	});

	it('returns false for a node not in the map', () => {
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('checks all sets in the stack snapshot', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty snapshot array', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		ignore_map.set(b, [new Set(['y'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(a, 'y')).toBe(false);
		expect(is_ignored(b, 'y')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		expect(typeof is_ignored(node, 'a')).toBe('boolean');
		expect(typeof is_ignored({}, 'a')).toBe('boolean');
	});

	it('returns false when not in dev mode, even if code is in the map', () => {
		configure(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
