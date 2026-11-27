import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: true, runes: false });
	});

	it('returns true when dev is on and the node has an ignore set containing the code', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set for the node', () => {
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns true if any one of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'target'])]);
		expect(is_ignored(node, 'target')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'missing')).toBe(false);
	});

	it('returns false when the node has an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('returns false when the node has only empty sets', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns false when dev is off even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		adjust({ dev: false, runes: false });
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('always returns a strict boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'nope')).toBe(false);
	});
});
