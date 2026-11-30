import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	const full_state = {
		filename: 'Component.svelte',
		rootDir: undefined,
		warning: () => true,
		dev: value,
		runes: false,
		component_name: 'Component',
		name: 'Component'
	};
	try {
		state.reset(full_state);
	} catch {
		// ignore
	}
	try {
		state.adjust(full_state);
	} catch {
		// ignore
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	it('returns true when dev is on and the node has a matching ignored code', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in the ignore set', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'other_code')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		const node = {};
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any set in the stack snapshot contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'd'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty snapshot', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		ignore_map.set(b, [new Set(['other'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
		expect(is_ignored(b, 'other')).toBe(true);
	});

	it('returns a falsy value when dev is off, even with a matching code', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBeFalsy();
	});
});
