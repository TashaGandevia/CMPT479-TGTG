import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	const options = {
		dev: value,
		runes: false,
		filename: '/test.svelte',
		rootDir: '/',
		warning: () => true,
		warningFilter: () => true
	};
	try {
		state.reset(options);
	} catch {
		// ignore
	}
	try {
		state.adjust(options);
	} catch {
		// ignore
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		state.ignore_map.clear();
		set_dev(true);
		state.ignore_map.clear();
	});

	it('returns true in dev mode when the code is in an ignore set for the node', () => {
		const node = { type: 'Fragment' };
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the code is not in any ignore set for the node', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		const node = {};
		const other = {};
		state.ignore_map.set(other, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns true if any of the sets contains the code', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['x']), new Set(['y']), new Set(['code_a', 'z'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		state.ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false for empty sets', () => {
		const node = {};
		state.ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		state.ignore_map.set(a, [new Set(['code_a'])]);
		state.ignore_map.set(b, [new Set(['code_b'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(a, 'code_b')).toBe(false);
		expect(is_ignored(b, 'code_b')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'code_a')).toBe(false);
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);

		set_dev(false);
		// reset may have cleared the map; re-populate it
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
