import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function setDev(value) {
	const full = {
		dev: value,
		filename: 'test.svelte',
		runes: true,
		warning_filter: () => true,
		rootDir: undefined,
		component_name: 'Test'
	};
	try {
		state.reset(full);
	} catch (e) {
		// ignore
	}
	try {
		state.adjust(full);
	} catch (e) {
		// ignore
	}
	// reset may clear the ignore map; callers set up entries afterwards
}

describe('is_ignored', () => {
	beforeEach(() => {
		setDev(true);
		ignore_map.clear();
	});

	it('returns false when node has no entry in ignore_map', () => {
		expect(state.dev).toBe(true);
		expect(is_ignored({ type: 'Foo' }, 'some_code')).toBe(false);
	});

	it('returns true when the code is in a set for the node (dev mode)', () => {
		expect(state.dev).toBe(true);
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b'])]);
		expect(is_ignored(node, 'code_c')).toBe(false);
	});

	it('returns true if any set among several contains the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b', 'code_c'])]);
		expect(is_ignored(node, 'code_c')).toBe(true);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false for an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('is keyed by node identity', () => {
		const node = { type: 'Foo' };
		const other = { type: 'Foo' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(other, 'code_a')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when not in dev mode even if code is ignored', () => {
		const node = {};
		setDev(false);
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
