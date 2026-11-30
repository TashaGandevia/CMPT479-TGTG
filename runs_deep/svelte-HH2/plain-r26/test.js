import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored } = state;

function set_dev(value) {
	const s = {
		filename: 'Component.svelte',
		rootDir: undefined,
		warning_filter: () => true,
		dev: value,
		runes: true,
		component_name: 'Component'
	};
	state.reset(s);
	state.adjust(s);
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		state.ignore_map.clear();
	});

	it('returns true when the node has an ignore set containing the code (dev mode)', () => {
		const node = { type: 'Fake' };
		state.ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false for a node not in the ignore map', () => {
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['x']), new Set(['y']), new Set(['target'])]);
		expect(is_ignored(node, 'target')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'missing')).toBe(false);
	});

	it('returns false for an empty snapshot array', () => {
		const node = {};
		state.ignore_map.set(node, []);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns false for empty sets', () => {
		const node = {};
		state.ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		state.ignore_map.set(a, [new Set(['code'])]);
		state.ignore_map.set(b, [new Set(['other'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'nope')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		set_dev(false);
		state.ignore_map.set(node, [new Set(['code'])]);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'code')).toBe(false);
	});
});
