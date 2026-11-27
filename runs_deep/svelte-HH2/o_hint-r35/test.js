import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map, adjust, reset } = state;

function set_dev(value) {
	try {
		adjust({ dev: value, runes: false, component_name: 'Test', filename: 'test.svelte' });
	} catch (e) {
		// ignore, try reset below
	}
	if (!!state.dev !== value) {
		try {
			reset({ dev: value, filename: 'test.svelte', warning: () => true });
		} catch (e) {
			// ignore
		}
	}
	if (!!state.dev !== value) {
		throw new Error('could not set dev state');
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has the code ignored', () => {
		set_dev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false in dev mode when the code is not ignored', () => {
		set_dev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false when the node is not in the map', () => {
		set_dev(true);
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns false for an empty ignore list', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('checks all sets in the ignore stack', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['a'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('returns falsy when not in dev mode even if code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBeFalsy();
	});
});
