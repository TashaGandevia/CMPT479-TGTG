import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function setDev(value) {
	try {
		state.adjust({ dev: value, runes: false });
	} catch {}
	if (state.dev !== value) {
		try {
			state.reset({
				dev: value,
				filename: 'test.svelte',
				warning_filter: () => true
			});
		} catch {}
	}
	if (state.dev !== value) {
		try {
			state.reset({ dev: value, filename: 'test.svelte', warningFilter: () => true });
			state.adjust({ dev: value });
		} catch {}
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		setDev(true);
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(state.dev).toBe(true);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in the ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false for a node not present in the ignore map', () => {
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns true if any of the sets in the list contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['a'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('always returns a boolean', () => {
		expect(is_ignored({}, 'x')).toBe(false);
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a'])]);
		setDev(false);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'a')).toBe(false);
	});
});
