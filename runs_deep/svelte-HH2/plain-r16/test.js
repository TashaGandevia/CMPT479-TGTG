import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	state.reset({ warning_filter: () => true, filename: 'test.svelte', dev: value });
	state.adjust({ dev: value, runes: false });
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	it('returns true when dev is on and the node has a matching code', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node has ignores but not the given code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['some_other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({}, 'any_code')).toBe(false);
	});

	it('returns false when the node has an empty ignore list', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'any_code')).toBe(false);
	});

	it('returns true if any of the ignore sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['first']), new Set(['second', 'target']), new Set()]);
		expect(is_ignored(node, 'target')).toBe(true);
		expect(is_ignored(node, 'first')).toBe(true);
		expect(is_ignored(node, 'missing')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'code')).toBe(false);
	});

	it('returns false when dev is off even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		set_dev(false);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('responds again once dev is switched back on', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		set_dev(false);
		expect(is_ignored(node, 'code')).toBe(false);
		set_dev(true);
		expect(is_ignored(node, 'code')).toBe(true);
	});
});
