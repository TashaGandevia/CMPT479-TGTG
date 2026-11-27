import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: true, runes: false });
	});

	it('returns true in dev mode when the node has a set containing the code', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false for a node not in the map', () => {
		const node = { type: 'Fragment' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false when the node has an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of multiple sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'target']), new Set()]);
		expect(is_ignored(node, 'target')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'missing')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		adjust({ dev: false, runes: false });
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(true);
		expect(is_ignored({}, 'code')).toBe(false);
		adjust({ dev: false, runes: false });
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('distinguishes nodes by identity', () => {
		const a = { type: 'A' };
		const b = { type: 'A' };
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});
});
