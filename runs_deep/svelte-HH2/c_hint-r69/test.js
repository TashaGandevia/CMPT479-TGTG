import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map, adjust } = state;

function set_dev(value) {
	adjust({ dev: value, runes: false });
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	afterEach(() => {
		ignore_map.clear();
		set_dev(false);
	});

	it('returns false when dev is false even if the code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns true in dev mode when the code is in an ignore set for the node', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false in dev mode when the node has no entry', () => {
		set_dev(true);
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('does not leak between different nodes', () => {
		set_dev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('always returns a boolean', () => {
		set_dev(true);
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		set_dev(false);
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
