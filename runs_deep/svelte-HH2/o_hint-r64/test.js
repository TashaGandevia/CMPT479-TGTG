import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	const s = {
		source: '',
		filename: 'test.svelte',
		dev: value,
		runes: true,
		component_name: 'Test',
		warning: () => true,
		rootDir: undefined
	};
	state.reset(s);
	try {
		state.adjust(s);
	} catch {
		// ignore; reset may have already set dev
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		state.ignore_map.clear();
	});

	it('returns true in dev mode when node has the code in an ignore set', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(state.dev).toBe(true);
		expect(state.is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node is not in the ignore map', () => {
		expect(state.is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['other_code'])]);
		expect(state.is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of multiple sets contains the code', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c'])]);
		expect(state.is_ignored(node, 'c')).toBe(true);
		expect(state.is_ignored(node, 'a')).toBe(true);
		expect(state.is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		state.ignore_map.set(node, []);
		expect(state.is_ignored(node, 'a')).toBe(false);
	});

	it('does not leak between different nodes', () => {
		const a = {};
		const b = {};
		state.ignore_map.set(a, [new Set(['x'])]);
		expect(state.is_ignored(a, 'x')).toBe(true);
		expect(state.is_ignored(b, 'x')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		expect(state.is_ignored(node, 'x')).toBe(false);
		state.ignore_map.set(node, [new Set(['x'])]);
		expect(state.is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		set_dev(false);
		state.ignore_map.set(node, [new Set(['x'])]);
		expect(state.dev).toBeFalsy();
		expect(state.is_ignored(node, 'x')).toBe(false);
	});
});
