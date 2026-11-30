import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	afterEach(() => {
		ignore_map.clear();
		adjust({ dev: false, runes: false });
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		adjust({ dev: false, runes: false });
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBeFalsy();
	});

	it('returns true in dev mode when the node has the code ignored', () => {
		adjust({ dev: true, runes: false });
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false in dev mode when the code is not in the node ignore sets', () => {
		adjust({ dev: true, runes: false });
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'other_code')).toBe(false);
	});

	it('returns false in dev mode for a node absent from the map', () => {
		adjust({ dev: true, runes: false });
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('does not match a different node object', () => {
		adjust({ dev: true, runes: false });
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		adjust({ dev: true, runes: false });
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		adjust({ dev: true, runes: false });
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false when the node only has empty sets', () => {
		adjust({ dev: true, runes: false });
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});
});
