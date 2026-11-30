import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		reset({ dev: true, filename: 'test.svelte', warning: () => true });
		ignore_map.clear();
	});

	it('returns true in dev mode when a set contains the code', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when code is not in any set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b'])]);
		expect(is_ignored(node, 'code_c')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'z'])]);
		expect(is_ignored(node, 'z')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false for a node not in the map', () => {
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode, even if code is present', () => {
		reset({ dev: false, filename: 'test.svelte', warning: () => true });
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		expect(is_ignored(node, 'a')).toBe(false);
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});
});
