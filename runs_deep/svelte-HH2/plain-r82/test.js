import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	reset({ filename: 'test.svelte', dev: value, warning: () => true });
	adjust({ dev: value });
}

describe('is_ignored', () => {
	beforeEach(() => {
		setDev(true);
		ignore_map.clear();
	});

	it('returns false for a node that is not in the ignore map', () => {
		const node = { type: 'Fragment' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when the node has a matching ignored code', () => {
		const node = { type: 'Element' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not ignored for the node', () => {
		const node = { type: 'Element' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'other_code')).toBe(false);
	});

	it('returns true when any of the sets in the stack contains the code', () => {
		const node = { type: 'Element' };
		ignore_map.set(node, [new Set(['first']), new Set(['second', 'third'])]);
		expect(is_ignored(node, 'first')).toBe(true);
		expect(is_ignored(node, 'third')).toBe(true);
		expect(is_ignored(node, 'fourth')).toBe(false);
	});

	it('returns false when the snapshot is an empty array', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns false when the sets are empty', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		setDev(false);
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns strict booleans', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'code')).toBe(false);
	});
});
