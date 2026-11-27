import { describe, it, expect, beforeEach } from 'vitest';
import {
	is_ignored,
	ignore_map,
	adjust,
	reset,
	dev
} from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	const state = {
		dev: value,
		filename: 'file.svelte',
		rootDir: undefined,
		runes: false,
		warningFilter: () => true,
		name: 'Component',
		component_name: 'Component'
	};
	for (const fn of [adjust, reset]) {
		if (!!dev === value && (value ? dev === true : true)) break;
		try {
			fn(state);
		} catch {
			// ignore and try the next function
		}
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		setDev(true);
	});

	it('returns true in dev mode when the node has the code ignored', () => {
		expect(dev).toBe(true);
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node is not in the map', () => {
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false when the array of sets is empty', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of the sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['x'])]);
		ignore_map.set(n2, [new Set(['y'])]);
		expect(is_ignored(n1, 'x')).toBe(true);
		expect(is_ignored(n1, 'y')).toBe(false);
		expect(is_ignored(n2, 'y')).toBe(true);
		expect(is_ignored(n2, 'x')).toBe(false);
	});

	it('returns a falsy value when not in dev mode, even if the code is ignored', () => {
		setDev(false);
		expect(dev).toBeFalsy();
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBeFalsy();
	});
});
