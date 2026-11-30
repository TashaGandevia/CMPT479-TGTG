import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	const s = {
		dev: value,
		filename: 'test.svelte',
		rootDir: undefined,
		warning_filter: () => true,
		runes: false,
		component_name: 'Test'
	};
	try {
		state.reset(s);
	} catch {}
	if (state.dev !== value) {
		try {
			state.adjust(s);
		} catch {}
	}
	if (state.dev !== value) {
		throw new Error('Could not set dev state to ' + value);
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching code', () => {
		set_dev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false in dev mode when the code is not present', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for an unknown node', () => {
		set_dev(true);
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('checks all sets in the list', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'z'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(true);
		expect(is_ignored(node, 'w')).toBe(false);
	});

	it('does not confuse different nodes', () => {
		set_dev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode, even with a matching code', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		set_dev(true);
		expect(is_ignored({}, 'nothing')).toBe(false);
		const node = {};
		ignore_map.set(node, [new Set(['c'])]);
		expect(typeof is_ignored(node, 'c')).toBe('boolean');
	});
});
