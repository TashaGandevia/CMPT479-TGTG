import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	adjust({ dev: value, runes: false });
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	afterEach(() => {
		ignore_map.clear();
		setDev(false);
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		setDev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when dev is false even if the code is ignored', () => {
		setDev(false);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		setDev(true);
		expect(is_ignored({ type: 'Unknown' }, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when the code is in any one of multiple sets', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'd'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('returns false for empty sets', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		setDev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('always returns a boolean', () => {
		setDev(false);
		expect(is_ignored({}, 'x')).toBe(false);
		setDev(true);
		expect(typeof is_ignored({}, 'x')).toBe('boolean');
	});

	it('reflects changes to dev mode', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		setDev(true);
		expect(is_ignored(node, 'x')).toBe(true);
		setDev(false);
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
