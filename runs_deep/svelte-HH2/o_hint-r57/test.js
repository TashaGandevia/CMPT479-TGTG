import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function configure(dev) {
	const opts = {
		dev,
		filename: 'test.svelte',
		rootDir: '/',
		runes: true,
		warning_filter: () => true,
		component_name: 'Test'
	};
	state.reset(opts);
	// make sure `dev` is set regardless of which function assigns it
	if (state.dev !== dev && typeof state.adjust === 'function') {
		state.adjust(opts);
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		configure(true);
		ignore_map.clear();
	});

	it('returns true when node has a matching ignored code in dev mode', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for unknown node', () => {
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns true if any of multiple sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(false);
		expect(is_ignored({}, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns false when not in dev mode, even if code is ignored', () => {
		configure(false);
		expect(state.dev).toBeFalsy();
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
