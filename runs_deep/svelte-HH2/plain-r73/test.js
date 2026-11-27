import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	const state = {
		dev: value,
		filename: 'test.svelte',
		warning_filter: () => true,
		warningFilter: () => true
	};
	reset(state);
	adjust(state);
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	it('returns false when the node has no entry in ignore_map', () => {
		const node = {};
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when a set for the node contains the code (dev mode)', () => {
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false when no set contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when any one of multiple sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false for an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('is keyed by node identity', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['some_code'])]);
		expect(is_ignored(a, 'some_code')).toBe(true);
		expect(is_ignored(b, 'some_code')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		set_dev(false);
		expect(is_ignored(node, 'some_code')).toBeFalsy();
	});
});
