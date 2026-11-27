import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: true, runes: false });
	});

	afterEach(() => {
		ignore_map.clear();
		adjust({ dev: false, runes: false });
	});

	it('returns true when node has a matching ignored code in dev mode', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in the ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'other_code')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		const node = {};
		ignore_map.set({}, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of the ignore sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['first']), new Set(['second', 'third'])]);
		expect(is_ignored(node, 'first')).toBe(true);
		expect(is_ignored(node, 'third')).toBe(true);
		expect(is_ignored(node, 'fourth')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false when node has an empty set', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		ignore_map.set(b, [new Set(['other'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(a, 'other')).toBe(false);
		expect(is_ignored(b, 'other')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		adjust({ dev: false, runes: false });
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns a boolean when in dev mode', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
		expect(typeof is_ignored(node, 'y')).toBe('boolean');
		expect(typeof is_ignored({}, 'y')).toBe('boolean');
	});
});
