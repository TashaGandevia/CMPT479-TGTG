import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	const options = {
		dev: value,
		filename: 'Test.svelte',
		warningFilter: () => true,
		generate: 'client',
		runes: false
	};
	state.reset(options);
	state.adjust(options);
}

describe('is_ignored', () => {
	beforeEach(() => {
		setDev(true);
		state.ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignore code', () => {
		const node = { type: 'Fake' };
		state.ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(state.dev).toBe(true);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node has no entry in the ignore map', () => {
		expect(is_ignored({ type: 'Unknown' }, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of the sets contains the code', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty list of ignore sets', () => {
		const node = {};
		state.ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between nodes', () => {
		const a = {};
		const b = {};
		state.ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('returns false when not in dev mode, even with a matching code', () => {
		const node = {};
		setDev(false);
		state.ignore_map.set(node, [new Set(['x'])]);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('returns a boolean', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['x'])]);
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
		expect(typeof is_ignored(node, 'y')).toBe('boolean');
		expect(typeof is_ignored({}, 'y')).toBe('boolean');
	});
});
