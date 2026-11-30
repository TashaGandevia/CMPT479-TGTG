import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		dev,
		filename: 'test.svelte',
		rootDir: undefined,
		warning_filter: () => true
	});
	adjust({
		dev,
		runes: true,
		component_name: 'Test',
		filename: 'test.svelte',
		rootDir: undefined,
		warning_filter: () => true
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in the ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'other_code')).toBe(false);
	});

	it('returns false for a node not present in the ignore map', () => {
		const node = {};
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for an entry with an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('checks across multiple sets in the stack snapshot', () => {
		const node = {};
		ignore_map.set(node, [new Set(['first']), new Set(['second', 'third'])]);
		expect(is_ignored(node, 'first')).toBe(true);
		expect(is_ignored(node, 'third')).toBe(true);
		expect(is_ignored(node, 'fourth')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		ignore_map.set(b, [new Set(['other'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
		expect(is_ignored(b, 'other')).toBe(true);
	});

	it('returns false when not in dev mode, even with a matching code', () => {
		setup(false);
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});
});
